import type { Team } from '../../../types/domain';
import type { GameLogRecord, GameRecord, PlayRecord, PlayerRecord } from '../../../types/db';
import type { HistoricalTeamGame } from '../../../types/baseData';
import type { PreviousMatchup, PreviousMatchups } from '../../../types/game';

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

type LeaderEntry = {
  playerId: number;
  name: string;
  pos: string;
  team: string;
  statLine: string;
};

const toLeaderEntry = (
  log: GameLogRecord,
  statLine: string,
  playersById: Map<number, ResultPlayer>,
  teamsById: Map<number, Team>
): LeaderEntry | null => {
  const player = playersById.get(log.playerId);
  if (!player) return null;
  const team = teamsById.get(player.teamId);
  return {
    playerId: player.id,
    name: `${player.first} ${player.last}`,
    pos: player.pos.toUpperCase(),
    team: team?.abbreviation || team?.name || '',
    statLine,
  };
};

const isLeaderEntry = (entry: LeaderEntry | null): entry is LeaderEntry => entry !== null;

const buildTeamStats = (teamId: number, points: number, plays: PlayRecord[]) => {
  const teamPlays = plays.filter(
    play => play.offenseId === teamId && play.call.kind !== 'try' && play.call.kind !== 'kickoff',
  );
  const passPlays = teamPlays.filter(play => play.playType === 'pass');
  const runPlays = teamPlays.filter(play => play.playType === 'run');
  const passYards = passPlays.reduce((sum, play) => sum + play.yardsGained, 0);
  const rushYards = runPlays.reduce((sum, play) => sum + play.yardsGained, 0);
  const firstDowns = teamPlays.filter(play => play.yardsGained >= play.yardsLeft).length;
  const turnovers = teamPlays.filter(
    play => play.result === 'interception' || play.result === 'fumble'
  ).length;
  const sacksAllowed = teamPlays.filter(play => play.result === 'sack').length;
  const explosivePlays = teamPlays.filter(
    play => (play.playType === 'run' || play.playType === 'pass') && play.yardsGained >= 20
  ).length;
  const playsCount = teamPlays.length;
  const passAttempts = passPlays.length;
  const runAttempts = runPlays.length;
  const timeOfPossessionSeconds = teamPlays.reduce(
    (sum, play) => sum + (
      play.timing.kind === 'regulation' ? Math.max(play.timing.elapsedSeconds, 0) : 0
    ),
    0
  );

  const drivesById = new Map<number, PlayRecord[]>();
  teamPlays.forEach(play => {
    const current = drivesById.get(play.driveId) ?? [];
    current.push(play);
    drivesById.set(play.driveId, current);
  });
  const redZoneTrips = Array.from(drivesById.values()).filter(drivePlays =>
    drivePlays.some(play => play.startingFP >= 80)
  );
  const redZoneTds = redZoneTrips.filter(drivePlays =>
    drivePlays.some(play => play.result === 'touchdown')
  ).length;

  const thirdDownAttempts = teamPlays.filter(play => play.down === 3).length;
  const thirdDownMade = teamPlays.filter(
    play => play.down === 3 && play.yardsGained >= play.yardsLeft
  ).length;
  const goForItFourthDownPlays = teamPlays.filter(
    play => play.down === 4 && play.playType !== 'punt' && play.playType !== 'field goal'
  );
  const fourthDownAttempts = goForItFourthDownPlays.length;
  const fourthDownMade = goForItFourthDownPlays.filter(
    play => play.yardsGained >= play.yardsLeft
  ).length;
  const totalYards = passYards + rushYards;
  const yardsPerPlay = playsCount ? Math.round((totalYards / playsCount) * 10) / 10 : 0;
  const yardsPerRun = runAttempts ? Math.round((rushYards / runAttempts) * 10) / 10 : 0;
  const yardsPerPass = passAttempts ? Math.round((passYards / passAttempts) * 10) / 10 : 0;

  return {
    points,
    totalYards,
    passYards,
    rushYards,
    firstDowns,
    turnovers,
    plays: playsCount,
    thirdDown: {
      made: thirdDownMade,
      attempts: thirdDownAttempts,
    },
    fourthDown: {
      made: fourthDownMade,
      attempts: fourthDownAttempts,
    },
    redZone: {
      tds: redZoneTds,
      trips: redZoneTrips.length,
    },
    sacksAllowed,
    explosivePlays,
    timeOfPossessionSeconds,
    yardsPerPlay,
    yardsPerRun,
    yardsPerPass,
  };
};

const buildTeamBoxScore = (
  teamId: number,
  logs: GameLogRecord[],
  playersByTeam: Map<number, Set<number>>,
  playersById: Map<number, ResultPlayer>,
  teamsById: Map<number, Team>
) => {
  const teamPlayerIds = playersByTeam.get(teamId) ?? new Set<number>();
  const teamLogs = logs.filter(log => teamPlayerIds.has(log.playerId));

  const passing = teamLogs
    .filter(log => log.pass_attempts > 0)
    .sort((a, b) => b.pass_yards - a.pass_yards)
    .map(log =>
      toLeaderEntry(
        log,
        `${log.pass_yards} yds • ${log.pass_touchdowns} TD • ${log.pass_interceptions} INT`,
        playersById,
        teamsById
      )
    )
    .filter(isLeaderEntry);

  const rushing = teamLogs
    .filter(log => log.rush_attempts > 0)
    .sort((a, b) => b.rush_yards - a.rush_yards)
    .map(log =>
      toLeaderEntry(
        log,
        `${log.rush_attempts} ATT • ${log.rush_yards} yds • ${log.rush_touchdowns} TD`,
        playersById,
        teamsById
      )
    )
    .filter(isLeaderEntry);

  const receiving = teamLogs
    .filter(log => log.receiving_catches > 0)
    .sort((a, b) => b.receiving_yards - a.receiving_yards)
    .map(log =>
      toLeaderEntry(
        log,
        `${log.receiving_catches} REC • ${log.receiving_yards} yds • ${log.receiving_touchdowns} TD`,
        playersById,
        teamsById
      )
    )
    .filter(isLeaderEntry);

  const defense = teamLogs
    .filter(log => log.tackles > 0 || log.sacks > 0 || log.interceptions > 0)
    .sort(
      (a, b) =>
        b.tackles + b.sacks * 2 + b.interceptions * 3 - (a.tackles + a.sacks * 2 + a.interceptions * 3)
    )
    .map(log =>
      toLeaderEntry(
        log,
        `${log.tackles} tk • ${log.sacks} sk • ${log.interceptions} INT`,
        playersById,
        teamsById
      )
    )
    .filter(isLeaderEntry);

  const kicking = teamLogs
    .filter(log => log.field_goals_attempted > 0 || log.extra_points_attempted > 0)
    .sort(
      (a, b) =>
        b.field_goals_made * 3 +
        b.extra_points_made -
        (a.field_goals_made * 3 + a.extra_points_made)
    )
    .map(log =>
      toLeaderEntry(
        log,
        `FG ${log.field_goals_made}/${log.field_goals_attempted} • XP ${log.extra_points_made}/${log.extra_points_attempted}`,
        playersById,
        teamsById
      )
    )
    .filter(isLeaderEntry);

  return { passing, rushing, receiving, defense, kicking };
};

export const buildGameResultSummary = (
  game: {
    teamA: Team;
    teamB: Team;
    scoreA: number;
    scoreB: number;
  },
  plays: PlayRecord[],
  logs: GameLogRecord[],
  players: ResultPlayer[],
  teamsById: Map<number, Team>
) => {
  const playersById = new Map(players.map(player => [player.id, player]));
  const playersByTeam = new Map<number, Set<number>>();
  players.forEach(player => {
    if (!playersByTeam.has(player.teamId)) playersByTeam.set(player.teamId, new Set());
    playersByTeam.get(player.teamId)!.add(player.id);
  });

  const passing = logs
    .filter(log => log.pass_attempts > 0)
    .sort((a, b) => b.pass_yards - a.pass_yards)
    .slice(0, 5)
    .map(log =>
      toLeaderEntry(
        log,
        `${log.pass_yards} yds • ${log.pass_touchdowns} TD • ${log.pass_interceptions} INT`,
        playersById,
        teamsById
      )
    )
    .filter(isLeaderEntry);

  const rushing = logs
    .filter(log => log.rush_attempts > 0)
    .sort((a, b) => b.rush_yards - a.rush_yards)
    .slice(0, 5)
    .map(log =>
      toLeaderEntry(log, `${log.rush_yards} yds • ${log.rush_touchdowns} TD`, playersById, teamsById)
    )
    .filter(isLeaderEntry);

  const receiving = logs
    .filter(log => log.receiving_catches > 0)
    .sort((a, b) => b.receiving_yards - a.receiving_yards)
    .slice(0, 5)
    .map(log =>
      toLeaderEntry(
        log,
        `${log.receiving_yards} yds • ${log.receiving_touchdowns} TD`,
        playersById,
        teamsById
      )
    )
    .filter(isLeaderEntry);

  const defense = logs
    .filter(log => log.tackles > 0 || log.sacks > 0 || log.interceptions > 0)
    .sort(
      (a, b) =>
        (b.tackles + b.sacks * 2 + b.interceptions * 3) -
        (a.tackles + a.sacks * 2 + a.interceptions * 3)
    )
    .slice(0, 5)
    .map(log =>
      toLeaderEntry(
        log,
        `${log.tackles} tk • ${log.sacks} sk • ${log.interceptions} INT`,
        playersById,
        teamsById
      )
    )
    .filter(isLeaderEntry);

  return {
    teamA: buildTeamStats(game.teamA.id, game.scoreA, plays),
    teamB: buildTeamStats(game.teamB.id, game.scoreB, plays),
    leaders: {
      passing,
      rushing,
      receiving,
      defense,
    },
    boxScore: {
      teamA: buildTeamBoxScore(game.teamA.id, logs, playersByTeam, playersById, teamsById),
      teamB: buildTeamBoxScore(game.teamB.id, logs, playersByTeam, playersById, teamsById),
    },
  };
};
