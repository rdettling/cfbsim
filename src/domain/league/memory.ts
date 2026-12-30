import type {
  GameDetailRecord,
  GameRecord,
  PlayerRecord,
  PlayRecord,
  PlayerSeasonStats,
} from '../../types/db';
import type { AwardDisplayEntry } from '../../types/awards';
import type { LeagueState, PlayoffGameSlot } from '../../types/league';
import type {
  AwardStatLineStats,
  SeasonMemory,
  SeasonPlayoffArchive,
} from '../../types/memory';
import { SeasonMemoryDataIntegrityError } from '../../types/memory';
import { buildAwards } from './awards';
import { AWARD_SCORING_POLICY } from './awardScoringConfig';
import { buildPlayerSeasons, flattenGameDetail } from './gameDetails';
import { PLAYOFF_ROUNDS, resolvePlayoffParticipant } from './postseason';
import { isNy6Bowl } from './utils/bowlSelection';
import { aggregatePlayerLogs } from './utils/stats/playerAggregates';
import { buildTeamAggregateTotalTables } from './utils/stats/teamAggregates';

const completedGame = (
  gamesById: Map<number, GameRecord>,
  gameId: number | undefined,
  year: number,
  label: string,
) => {
  const game = gameId === undefined ? undefined : gamesById.get(gameId);
  if (!game || game.year !== year || game.winnerId === null) {
    throw new SeasonMemoryDataIntegrityError(
      `Season ${year} is missing a completed ${label} game.`,
    );
  }
  return game;
};

const buildPlayoffArchive = (
  league: LeagueState,
  gamesById: Map<number, GameRecord>,
): SeasonPlayoffArchive => {
  const year = league.info.currentYear;
  const format = league.seasonSettings.playoff.teams;
  if (league.playoff.seeds.length !== format) {
    throw new SeasonMemoryDataIntegrityError(
      `Season ${year} has an incomplete ${format}-team playoff field.`,
    );
  }
  const teamIds = new Set(league.teams.map(team => team.id));
  if (
    new Set(league.playoff.seeds).size !== league.playoff.seeds.length ||
    league.playoff.seeds.some(teamId => !teamIds.has(teamId))
  ) {
    throw new SeasonMemoryDataIntegrityError(
      `Season ${year} has an invalid ${format}-team playoff field.`,
    );
  }
  const winners = new Map<PlayoffGameSlot, number>();
  const gameIds = new Map<PlayoffGameSlot, number>();
  for (const round of PLAYOFF_ROUNDS[format]) {
    for (const { slot, participants } of round.matchups) {
      const game = completedGame(gamesById, league.playoff[slot], year, round.label);
      const [home, away] = participants.map(participant =>
        resolvePlayoffParticipant(participant, league.playoff.seeds, winners),
      );
      if (
        game.gameType !== round.gameType ||
        game.teamAId !== home ||
        game.teamBId !== away ||
        (game.winnerId !== home && game.winnerId !== away)
      ) {
        throw new SeasonMemoryDataIntegrityError(
          `Season ${year} has an invalid ${round.label} matchup.`,
        );
      }
      winners.set(slot, game.winnerId!);
      gameIds.set(slot, game.id);
    }
  }
  return {
    configuration: structuredClone(league.seasonSettings.playoff),
    seeds: league.playoff.seeds.slice(),
    games: { ...Object.fromEntries(gameIds), natty: gameIds.get('natty')! },
  };
};

const buildSeasonMemory = (
  league: LeagueState,
  games: GameRecord[],
  players: PlayerRecord[],
  finalAwards: AwardDisplayEntry[],
  awardStatsByPlayer: Map<number, AwardStatLineStats>,
  plays: PlayRecord[],
): SeasonMemory => {
  const year = league.info.currentYear;
  const yearGames = games.filter(
    game => game.year === year && game.winnerId !== null,
  );
  const gamesById = new Map(yearGames.map(game => [game.id, game]));
  const teamsByName = new Map(league.teams.map(team => [team.name, team]));
  const totals = buildTeamAggregateTotalTables(
    league.teams,
    yearGames,
    plays,
    year,
  );
  const awards = finalAwards.flatMap(entry => {
    const winner = entry.placements.find(placement => placement.key === 'first')?.player;
    if (!winner) return [];
    const player = players.find(candidate => candidate.id === winner.id);
    const team = teamsByName.get(winner.teamName);
    const stats = awardStatsByPlayer.get(winner.id);
    if (!player || !team || !stats) {
      throw new SeasonMemoryDataIntegrityError(
        `Season ${year} has an invalid ${entry.categorySlug} award winner.`,
      );
    }
    return [{
      categorySlug: entry.categorySlug,
      playerId: player.id,
      teamId: team.id,
      stats,
    }];
  });
  const playoff = buildPlayoffArchive(league, gamesById);
  const playoffGameIds = new Set(Object.values(playoff.games));
  const conferenceChampions = league.conferences
    .filter(conference => conference.confName !== 'Independent')
    .map(conference => {
      if (playoff.configuration.teams === 24) {
        const champion = conference.finalStandings?.entries[0];
        if (!champion || conference.championship !== null) {
          throw new SeasonMemoryDataIntegrityError(
            `Season ${year} has no standings champion for ${conference.confName}.`,
          );
        }
        return { conferenceName: conference.confName, teamId: champion.teamId, championshipGameId: null };
      }
      if (conference.championship === null || conference.finalStandings === null) {
        throw new SeasonMemoryDataIntegrityError(
          `Season ${year} has no ${conference.confName} championship.`,
        );
      }
      const game = completedGame(
        gamesById,
        conference.championship,
        year,
        `${conference.confName} championship`,
      );
      if (game.gameType !== 'conference_championship') {
        throw new SeasonMemoryDataIntegrityError(
          `Season ${year} has an invalid ${conference.confName} championship game type.`,
        );
      }
      const frozenFinalists = conference.finalStandings.entries.slice(0, 2);
      const finalistIds = new Set(frozenFinalists.map(entry => entry.teamId));
      if (
        frozenFinalists.length !== 2 ||
        finalistIds.size !== 2 ||
        !finalistIds.has(game.teamAId) ||
        !finalistIds.has(game.teamBId)
      ) {
        throw new SeasonMemoryDataIntegrityError(
          `Season ${year} has invalid ${conference.confName} championship participants.`,
        );
      }
      return {
        conferenceName: conference.confName,
        teamId: game.winnerId!,
        championshipGameId: game.id,
      };
    });
  const bowls = yearGames
    .filter(game => game.gameType === 'bowl' && !playoffGameIds.has(game.id))
    .map(game => ({
      gameId: game.id,
      name: game.name ?? 'Bowl',
      tier: isNy6Bowl(game.name)
        ? 'ny6' as const
        : 'other' as const,
    }))
    .sort((left, right) => left.gameId - right.gameId);

  return {
    year,
    teamSnapshots: league.teams.map(team => ({
      teamId: team.id,
      conference: team.confName,
      rating: team.rating,
      prestige: team.prestige,
      ranking: team.ranking,
      record: team.record,
      offense: totals.offense[team.name],
      defense: totals.defense[team.name],
    })),
    postseason: {
      playoff,
      conferenceChampions,
      bowls,
    },
    awards,
  };
};

export interface CompletedSeasonArtifacts {
  memory: SeasonMemory;
  playerSeasons: PlayerSeasonStats[];
}

export const buildCompletedSeasonArtifacts = (
  league: LeagueState,
  games: GameRecord[],
  details: GameDetailRecord[],
  players: PlayerRecord[],
): CompletedSeasonArtifacts => {
  const year = league.info.currentYear;
  const yearGames = games.filter(game => game.year === year);
  const unfinishedGame = yearGames.find(game => game.winnerId === null);
  if (unfinishedGame) {
    throw new SeasonMemoryDataIntegrityError(
      `Season ${year} has unfinished game ${unfinishedGame.id}.`,
    );
  }
  const completedGames = yearGames;
  const detailsByGameId = new Map(
    details
      .filter(detail => detail.year === year)
      .map(detail => [detail.gameId, detail]),
  );
  const missingDetail = completedGames.find(game => !detailsByGameId.has(game.id));
  if (missingDetail) {
    throw new SeasonMemoryDataIntegrityError(
      `Completed game ${missingDetail.id} has no detail record.`,
    );
  }

  const flattenedDetails = [...detailsByGameId.values()].map(flattenGameDetail);
  const logs = flattenedDetails.flatMap(detail => detail.logs);
  const plays = flattenedDetails.flatMap(detail => detail.plays);
  const { final } = buildAwards(league, players, yearGames, logs);

  const awardGameTypes = new Set<GameRecord['gameType']>(
    AWARD_SCORING_POLICY.eligibleGameTypes,
  );
  const awardGameIds = new Set(
    completedGames
      .filter(game => awardGameTypes.has(game.gameType))
      .map(game => game.id),
  );
  const awardTotals = aggregatePlayerLogs(
    logs.filter(log => awardGameIds.has(log.gameId)),
  );
  const awardStatsByPlayer = new Map<number, AwardStatLineStats>();
  awardTotals.forEach((totals, playerId) => {
    const { playerId: _playerId, ...stats } = totals;
    awardStatsByPlayer.set(playerId, stats);
  });

  return {
    memory: buildSeasonMemory(
      league,
      yearGames,
      players,
      final,
      awardStatsByPlayer,
      plays,
    ),
    playerSeasons: buildPlayerSeasons(year, [...detailsByGameId.values()], players),
  };
};
