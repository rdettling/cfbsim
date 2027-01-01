import type { GameDetailRecord, GameLogRecord, GameRecord, PlayerRecord } from '../../../types/db';
import type { HistoricalTeamGame } from '../../../types/baseData';
import type { PreviousMatchup, PreviousMatchups } from '../../../types/game';
import type { GameTeamStats } from '../../../types/stats';
import { average } from './statMath';

export const buildPreviousMatchups = ({
  targetGame,
  simulatedGames,
  historicalGames,
  dynastyStartYear,
  teamBName,
}: {
  targetGame: GameRecord;
  simulatedGames: GameRecord[];
  historicalGames: HistoricalTeamGame[];
  dynastyStartYear: number;
  teamBName: string;
}): PreviousMatchups => {
  const simulated = simulatedGames
    .filter(game => {
    const sameTeams =
      (game.teamAId === targetGame.teamAId && game.teamBId === targetGame.teamBId) ||
      (game.teamAId === targetGame.teamBId && game.teamBId === targetGame.teamAId);
    const beforeTarget =
      game.year < targetGame.year ||
      (game.year === targetGame.year &&
        (game.weekPlayed < targetGame.weekPlayed ||
          (game.weekPlayed === targetGame.weekPlayed && game.id < targetGame.id)));
    return sameTeams && beforeTarget && game.winnerId !== null;
  })
  .map(game => {
    const targetTeamAIsGameTeamA = game.teamAId === targetGame.teamAId;
    return {
      rowKey: `simulated:${game.id}`,
      source: 'simulated' as const,
      gameId: game.id,
      year: game.year,
      week: game.weekPlayed,
      label: game.baseLabel,
      site: game.neutralSite
        ? 'neutral' as const
        : game.homeTeamId === targetGame.teamAId
          ? 'teamA-home' as const
          : 'teamB-home' as const,
      teamAScore: targetTeamAIsGameTeamA ? game.scoreA ?? 0 : game.scoreB ?? 0,
      teamBScore: targetTeamAIsGameTeamA ? game.scoreB ?? 0 : game.scoreA ?? 0,
      winnerSide: game.winnerId === targetGame.teamAId
        ? 'teamA' as const
        : game.winnerId === targetGame.teamBId
          ? 'teamB' as const
          : null,
      orderId: game.id,
    };
  });

  const historical = historicalGames
    .filter(game =>
      game.opponent === teamBName &&
      game.year < dynastyStartYear &&
      game.year < targetGame.year
    )
    .map(game => ({
      rowKey: `historical:${game.sourceId}`,
      source: 'historical' as const,
      gameId: null,
      year: game.year,
      week: game.weekPlayed,
      label: game.label,
      site: game.location === 'Neutral'
        ? 'neutral' as const
        : game.location === 'Home'
          ? 'teamA-home' as const
          : 'teamB-home' as const,
      teamAScore: game.teamScore,
      teamBScore: game.opponentScore,
      winnerSide: game.teamScore > game.opponentScore
        ? 'teamA' as const
        : game.opponentScore > game.teamScore
          ? 'teamB' as const
          : null,
      orderId: game.sourceId,
    }));

  const meetings: Array<PreviousMatchup & { orderId: number }> = [...simulated, ...historical];
  const series = meetings.reduce(
    (record, meeting) => {
      if (meeting.winnerSide === 'teamA') record.teamAWins += 1;
      else if (meeting.winnerSide === 'teamB') record.teamBWins += 1;
      else record.ties += 1;
      return record;
    },
    { teamAWins: 0, teamBWins: 0, ties: 0 },
  );
  const rows = meetings
    .sort((left, right) =>
      right.year - left.year ||
      right.week - left.week ||
      right.orderId - left.orderId
    )
    .slice(0, 5)
    .map(({ orderId: _orderId, ...matchup }) => matchup);

  return { rows, series };
};

type ResultPlayer = Pick<PlayerRecord, 'id' | 'first' | 'last' | 'pos' | 'teamId'>;

type BoxScoreEntry = {
  playerId: number;
  name: string;
  pos: string;
  statLine: string;
};

const toBoxScoreEntry = (
  log: GameLogRecord,
  statLine: string,
  playersById: Map<number, ResultPlayer>,
): BoxScoreEntry | null => {
  const player = playersById.get(log.playerId);
  if (!player) return null;
  return {
    playerId: player.id,
    name: `${player.first} ${player.last}`,
    pos: player.pos.toUpperCase(),
    statLine,
  };
};

const isBoxScoreEntry = (entry: BoxScoreEntry | null): entry is BoxScoreEntry => entry !== null;

const buildTeamBoxScore = (
  teamId: number,
  logs: GameLogRecord[],
  playersById: Map<number, ResultPlayer>,
) => {
  const teamLogs = logs.filter(log => playersById.get(log.playerId)?.teamId === teamId);

  const passing = teamLogs
    .filter(log => log.pass_attempts > 0 || log.sacks_taken > 0)
    .sort((a, b) => b.pass_yards - a.pass_yards)
    .map(log =>
      toBoxScoreEntry(
        log,
        `${log.pass_completions}/${log.pass_attempts} • ${log.pass_yards} yds • ${log.pass_touchdowns} TD • ${log.pass_interceptions} INT • ${log.sacks_taken} SK`,
        playersById,
      )
    )
    .filter(isBoxScoreEntry);

  const rushing = teamLogs
    .filter(log => log.rush_attempts > 0)
    .sort((a, b) => b.rush_yards - a.rush_yards)
    .map(log =>
      toBoxScoreEntry(
        log,
        `${log.rush_attempts} ATT • ${log.rush_yards} yds • ${log.rush_touchdowns} TD`,
        playersById,
      )
    )
    .filter(isBoxScoreEntry);

  const receiving = teamLogs
    .filter(log => log.receiving_targets > 0)
    .sort((a, b) => b.receiving_yards - a.receiving_yards)
    .map(log =>
      toBoxScoreEntry(
        log,
        `${log.receiving_catches}/${log.receiving_targets} REC/TGT • ${log.receiving_yards} yds • ${log.receiving_touchdowns} TD`,
        playersById,
      )
    )
    .filter(isBoxScoreEntry);

  const defense = teamLogs
    .filter(log => log.tackles || log.sacks || log.interceptions || log.fumbles_forced || log.fumbles_recovered)
    .sort(
      (a, b) =>
        b.tackles + b.sacks * 2 + b.interceptions * 3 - (a.tackles + a.sacks * 2 + a.interceptions * 3)
    )
    .map(log =>
      toBoxScoreEntry(
        log,
        `${log.tackles} TKL • ${log.sacks} SK • ${log.interceptions} INT • ${log.fumbles_forced} FF • ${log.fumbles_recovered} FR`,
        playersById,
      )
    )
    .filter(isBoxScoreEntry);

  const kicking = teamLogs
    .filter(log => log.field_goals_attempted > 0 || log.extra_points_attempted > 0)
    .sort(
      (a, b) =>
        b.field_goals_made * 3 +
        b.extra_points_made -
        (a.field_goals_made * 3 + a.extra_points_made)
    )
    .map(log =>
      toBoxScoreEntry(
        log,
        `FG ${log.field_goals_made}/${log.field_goals_attempted} • XP ${log.extra_points_made}/${log.extra_points_attempted}`,
        playersById,
      )
    )
    .filter(isBoxScoreEntry);

  const punting = teamLogs
    .filter(log => log.punts > 0)
    .sort((a, b) => b.punt_yards - a.punt_yards)
    .map(log => toBoxScoreEntry(
      log,
      `${log.punts} P • ${log.punt_yards} yds • ${average(log.punt_yards, log.punts).toFixed(1)} avg • ${log.punt_touchbacks} TB`,
      playersById,
    ))
    .filter(isBoxScoreEntry);

  return { passing, rushing, receiving, defense, kicking, punting };
};

const projectTeamStats = (stats: GameTeamStats) => {
  const totalYards = stats.passYards + stats.rushYards;
  return {
    ...stats,
    totalYards,
    yardsPerPlay: average(totalYards, stats.plays),
    yardsPerRun: average(stats.rushYards, stats.runAttempts),
    yardsPerPass: average(stats.passYards, stats.passAttempts),
  };
};

export const buildGameResultSummary = (
  game: Pick<GameRecord, 'teamAId' | 'teamBId'>,
  teamStats: GameDetailRecord['teamStats'],
  logs: GameLogRecord[],
  players: ResultPlayer[],
) => {
  const playersById = new Map(players.map(player => [player.id, player]));
  return {
    teamA: projectTeamStats(teamStats.teamA),
    teamB: projectTeamStats(teamStats.teamB),
    boxScore: {
      teamA: buildTeamBoxScore(game.teamAId, logs, playersById),
      teamB: buildTeamBoxScore(game.teamBId, logs, playersById),
    },
  };
};
