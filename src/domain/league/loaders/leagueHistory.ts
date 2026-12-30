import { buildBracket } from './postseason/buildBracket';
import { getAllSeasonMemories } from '../../../db/seasonMemoryRepo';
import { loadLeaguePlayersSnapshot } from '../../../db/leagueRepo';
import {
  getAllHistoricalPlayers,
  getGamesByYear,
} from '../../../db/simRepo';
import type { GameRecord } from '../../../types/db';
import type { Team } from '../../../types/domain';
import {
  SeasonMemoryDataIntegrityError,
  type SeasonMemory,
  type SeasonTeamSnapshot,
} from '../../../types/memory';
import { buildTeamAccomplishments } from '../memoryProjection';
import { projectSeasonAwardWinners } from '../utils/awardDisplay';
import type {
  BowlGameEntry,
  PlayoffBracket,
} from '../../../types/postseason';
import { buildLeagueNavigationEnvelope } from './navigationEnvelope';

export interface LeagueHistoryTeam {
  id: number;
  name: string;
  conference: string;
  record: string;
  ranking: number;
  rating: number;
  prestige: number;
}

const requireValue = <T>(value: T | null | undefined, message: string): T => {
  if (value === null || value === undefined) {
    throw new SeasonMemoryDataIntegrityError(message);
  }
  return value;
};

const toHistoryTeam = (
  teamId: number,
  teamsById: Map<number, Team>,
  snapshotsByTeamId: Map<number, SeasonTeamSnapshot>,
  year: number,
): LeagueHistoryTeam => {
  const team = requireValue(
    teamsById.get(teamId),
    `Season ${year} references missing team ${teamId}.`,
  );
  const snapshot = requireValue(
    snapshotsByTeamId.get(teamId),
    `Season ${year} is missing the ${team.name} team snapshot.`,
  );
  return {
    id: team.id,
    name: team.name,
    conference: snapshot.conference,
    record: snapshot.record,
    ranking: snapshot.ranking,
    rating: snapshot.rating,
    prestige: snapshot.prestige,
  };
};

const buildArchivedBracket = (
  memory: SeasonMemory,
  gamesById: Map<number, GameRecord>,
  teamsById: Map<number, Team>,
): PlayoffBracket => {
  const playoff = memory.postseason.playoff;
  return buildBracket({
    format: playoff.configuration.teams,
    seeds: playoff.seeds,
    teamsById,
    getGame: slot => {
      const gameId = requireValue(playoff.games[slot], `Season ${memory.year} has no game for playoff slot ${slot}.`);
      const game = requireValue(gamesById.get(gameId), `Season ${memory.year} references missing playoff game ${gameId}.`);
      if (!teamsById.has(game.teamAId) || !teamsById.has(game.teamBId)) {
        throw new SeasonMemoryDataIntegrityError(`Season ${memory.year} playoff game ${gameId} references a missing team.`);
      }
      return game;
    },
  });
};

const buildBowlEntries = (
  memory: SeasonMemory,
  gamesById: Map<number, GameRecord>,
  teamsById: Map<number, Team>,
  snapshotsByTeamId: Map<number, SeasonTeamSnapshot>,
): BowlGameEntry[] => {
  const championIds = new Set(
    memory.postseason.conferenceChampions.map(entry => entry.teamId),
  );
  return memory.postseason.bowls.map(entry => {
    const game = requireValue(
      gamesById.get(entry.gameId),
      `Season ${memory.year} references missing bowl game ${entry.gameId}.`,
    );
    const teamA = requireValue(teamsById.get(game.teamAId), 'Bowl team is missing.');
    const teamB = requireValue(teamsById.get(game.teamBId), 'Bowl team is missing.');
    const snapshotA = requireValue(
      snapshotsByTeamId.get(teamA.id),
      `Season ${memory.year} is missing the ${teamA.name} snapshot.`,
    );
    const snapshotB = requireValue(
      snapshotsByTeamId.get(teamB.id),
      `Season ${memory.year} is missing the ${teamB.name} snapshot.`,
    );
    return {
      gameId: game.id,
      name: entry.name,
      status: 'final',
      tier: entry.tier,
      teams: [
        {
          name: teamA.name,
          conference: snapshotA.conference,
          isConferenceChampion: championIds.has(teamA.id),
          ranking: game.rankATOG || null,
          record: snapshotA.record,
          spread: null,
          score: game.scoreA,
          isWinner: game.winnerId === teamA.id,
        },
        {
          name: teamB.name,
          conference: snapshotB.conference,
          isConferenceChampion: championIds.has(teamB.id),
          ranking: game.rankBTOG || null,
          record: snapshotB.record,
          spread: null,
          score: game.scoreB,
          isWinner: game.winnerId === teamB.id,
        },
      ],
    };
  });
};

export const loadLeagueHistory = async (requestedYear?: number) => {
  if (requestedYear !== undefined && !Number.isInteger(requestedYear)) {
    throw new Error('Invalid league history season.');
  }
  const { league, players } = await loadLeaguePlayersSnapshot();
  const memories = await getAllSeasonMemories();
  const years = memories.map(memory => memory.year);
  const envelope = buildLeagueNavigationEnvelope(league);
  if (!memories.length) return { ...envelope, years, season: null };

  const selectedYear = requestedYear ?? years[0];
  const memory = memories.find(entry => entry.year === selectedYear);
  if (!memory) {
    throw new Error(`League history is unavailable for the ${selectedYear} season.`);
  }

  const [games, historicalPlayers] = await Promise.all([
    getGamesByYear(selectedYear),
    getAllHistoricalPlayers(),
  ]);
  const gamesById = new Map(games.map(game => [game.id, game]));
  const teamsById = new Map(league.teams.map(team => [team.id, team]));
  const snapshotsByTeamId = new Map(
    memory.teamSnapshots.map(snapshot => [snapshot.teamId, snapshot]),
  );
  const identitiesById = new Map(
    [...players, ...historicalPlayers].map(player => [player.id, player]),
  );
  const championshipGame = requireValue(
    gamesById.get(memory.postseason.playoff.games.natty),
    `Season ${selectedYear} is missing its national championship game.`,
  );
  const championId = requireValue(
    championshipGame.winnerId,
    `Season ${selectedYear} has no national champion.`,
  );
  const runnerUpId = championshipGame.teamAId === championId
    ? championshipGame.teamBId
    : championshipGame.teamAId;
  const champion = toHistoryTeam(championId, teamsById, snapshotsByTeamId, selectedYear);
  const runnerUp = toHistoryTeam(runnerUpId, teamsById, snapshotsByTeamId, selectedYear);
  const score = (teamId: number) =>
    teamId === championshipGame.teamAId
      ? championshipGame.scoreA ?? 0
      : championshipGame.scoreB ?? 0;
  const userTeam = league.teams.find(team => team.name === league.info.team) ?? league.teams[0];

  return {
    ...envelope,
    years,
    season: {
      year: selectedYear,
      playoff: {
        ...memory.postseason.playoff.configuration,
        bracket: buildArchivedBracket(memory, gamesById, teamsById),
      },
      championship: {
        gameId: championshipGame.id,
        champion,
        runnerUp,
        championScore: score(championId),
        runnerUpScore: score(runnerUpId),
      },
      userTeam: {
        ...toHistoryTeam(userTeam.id, teamsById, snapshotsByTeamId, selectedYear),
        accomplishments: buildTeamAccomplishments(userTeam.id, memory, gamesById),
      },
      finalRankings: memory.teamSnapshots
        .slice()
        .sort((left, right) => left.ranking - right.ranking)
        .slice(0, 25)
        .map(snapshot =>
          toHistoryTeam(snapshot.teamId, teamsById, snapshotsByTeamId, selectedYear)
        ),
      conferenceChampions: memory.postseason.conferenceChampions.map(entry => ({
        conferenceName: entry.conferenceName,
        team: toHistoryTeam(entry.teamId, teamsById, snapshotsByTeamId, selectedYear),
        championshipGameId: entry.championshipGameId,
      })),
      bowls: buildBowlEntries(memory, gamesById, teamsById, snapshotsByTeamId),
      awards: projectSeasonAwardWinners(memory, identitiesById, teamsById),
    },
  };
};
