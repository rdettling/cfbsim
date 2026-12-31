import type { LeagueState } from '../../types/league';
import type { SimGame, StartersCache } from '../../types/sim';
import type {
  GameDetailRecord,
  GameRecord,
  DriveRecord,
  PlayRecord,
  PlayerRecord,
} from '../../types/db';
import type { GameData, Drive } from '../../types/game';
import type { Team } from '../../types/domain';
import type { NewsItem } from '../../types/news';
import {
  loadLeague,
  requireCurrentRoster,
  saveLeague,
} from '../../db/leagueRepo';
import {
  getGameById,
  getGamesByWeek,
  getAllGames,
  getGameDetail,
  getGameDetailsByYear,
  commitSimulationBatch,
} from '../../db/simRepo';
import { loadOddsContext } from '../odds';
import { buildWatchability } from './games';
import { canStartLiveGame } from './liveGameEligibility';
import {
  simGame,
  buildDriveResponse,
  buildGameData,
  hydrateGame,
} from './engine';
import {
  buildStartersCache,
  createGameLogsFromPlays,
  loadPlayersMap,
} from './statistics';
import { updateRankings } from './rankings';
import { formatRecord, updateTeamRecords } from './teamRecords';
import { handleSpecialWeeks } from './postseason';
import { buildGameDetail, flattenGameDetail } from '../league/gameDetails';
import { extractGameStoryFacts } from '../news/facts';
import { generateGameNews } from '../news/generate';
import { generateWeeklyRankingNews } from '../news/rankings';
import { buildPerformanceIndexMap } from '../league/utils/stats/teamPerformance';

const refreshFutureGameSnapshots = (
  games: GameRecord[],
  teamsById: Map<number, Team>,
  teamCount: number,
) => {
  games.forEach(game => {
    if (game.winnerId) return;
    const teamA = teamsById.get(game.teamAId);
    const teamB = teamsById.get(game.teamBId);
    if (!teamA || !teamB) return;
    game.rankATOG = teamA.ranking;
    game.rankBTOG = teamB.ranking;
    game.watchability = buildWatchability(game, teamCount);
  });
};

export const completeRankingsForWeek = (
  league: LeagueState,
  games: GameRecord[],
  details: GameDetailRecord[],
  teamsById: Map<number, Team>,
) => {
  const week = league.info.currentWeek;
  if (league.info.lastRankingsWeek === week) return { completed: false, story: null };
  const weekGames = games.filter(game =>
    game.year === league.info.currentYear && game.weekPlayed === week);
  if (!weekGames.length || weekGames.some(game => game.winnerId === null)) {
    return { completed: false, story: null };
  }
  const updates = updateRankings(
    league.info,
    league.teams,
    league.seasonSettings.playoff.teams,
    buildPerformanceIndexMap(
      league.teams,
      games.filter(game => game.year === league.info.currentYear),
      details.filter(detail => detail.year === league.info.currentYear),
    ),
  );
  league.info.lastRankingsWeek = week;
  refreshFutureGameSnapshots(games, teamsById, league.teams.length);
  const story = generateWeeklyRankingNews({
    year: league.info.currentYear,
    week,
    updates,
    teamsById,
  })?.item ?? null;
  return { completed: true, story };
};

export const getGamesToLiveSim = async () => {
  const league = await loadLeague();
  if (!league) throw new Error('No league found. Start a new game.');
  const unplayed = (await getGamesByWeek(league.info.currentWeek)).filter(
    game => canStartLiveGame(league, game),
  );
  const teamsById = new Map(league.teams.map(team => [team.id, team]));

  unplayed.sort((a, b) => b.watchability - a.watchability);

  const userTeam = league.teams.find(team => team.name === league.info.team);
  const userGames: typeof unplayed = [];
  const otherGames: typeof unplayed = [];
  unplayed.forEach(game => {
    if (userTeam && (game.teamAId === userTeam.id || game.teamBId === userTeam.id)) {
      userGames.push(game);
    } else {
      otherGames.push(game);
    }
  });

  const gamesData = [...userGames, ...otherGames].map(game => {
    const teamA = teamsById.get(game.teamAId)!;
    const teamB = teamsById.get(game.teamBId)!;
    return {
      id: game.id,
      teamAId: teamA.id,
      teamBId: teamB.id,
      homeTeamId: game.homeTeamId,
      awayTeamId: game.awayTeamId,
      neutralSite: game.neutralSite,
      venue: game.venue,
      teamA: { name: teamA.name, ranking: game.rankATOG, record: teamA.record },
      teamB: { name: teamB.name, ranking: game.rankBTOG, record: teamB.record },
      label: game.baseLabel,
      watchability: game.watchability,
      is_user_game: userTeam ? (game.teamAId === userTeam.id || game.teamBId === userTeam.id) : false,
    };
  });

  return { games: gamesData, week: league.info.currentWeek };
};

export type PreparedInteractiveLiveGameComplete = {
  status: 'complete';
  drives: Drive[];
  game: GameData;
  pregameWinProbabilityA: number;
  is_user_game: boolean;
};

export type PreparedInteractiveLiveGameReady = {
  status: 'ready';
  league: LeagueState;
  record: GameRecord;
  teamsById: Map<number, Team>;
  starters: StartersCache;
  playersById: Map<number, PlayerRecord>;
  simGame: SimGame;
  preRecordA: string;
  preRecordB: string;
  is_user_game: boolean;
};

export type PreparedInteractiveLiveGame = PreparedInteractiveLiveGameComplete | PreparedInteractiveLiveGameReady;

export const prepareInteractiveLiveGame = async (gameId: number): Promise<PreparedInteractiveLiveGame> => {
  const league = await loadLeague();
  if (!league) throw new Error('No league found. Start a new game.');
  await requireCurrentRoster(league);
  const record = await getGameById(gameId);
  if (!record) throw new Error('Game not found.');

  const teamsById = new Map(league.teams.map(team => [team.id, team]));
  const userTeam = league.teams.find(team => team.name === league.info.team);
  const isUserGame = userTeam ? (record.teamAId === userTeam.id || record.teamBId === userTeam.id) : false;

  if (record.winnerId !== null) {
    const detail = await getGameDetail(gameId);
    if (!detail) throw new Error('Completed game detail is unavailable.');
    const { drives, plays } = flattenGameDetail(detail);
    return {
      status: 'complete',
      drives: buildDriveResponse(drives, plays, teamsById),
      game: buildGameData(record, teamsById),
      pregameWinProbabilityA: record.winProbA,
      is_user_game: isUserGame,
    };
  }

  if (!canStartLiveGame(league, record)) {
    throw new Error('Live simulation is available for unplayed games in the current week.');
  }

  const preRecordA = teamsById.get(record.teamAId)?.record ?? '';
  const preRecordB = teamsById.get(record.teamBId)?.record ?? '';

  const starters = await buildStartersCache(league.teams);
  const playersById = await loadPlayersMap(league.teams);
  const simGameObj = hydrateGame(record, teamsById);

  return {
    status: 'ready',
    league,
    record,
    teamsById,
    starters,
    playersById,
    simGame: simGameObj,
    preRecordA,
    preRecordB,
    is_user_game: isUserGame,
  };
};

const buildCompletedGame = (
  record: GameRecord,
  simulation: SimGame,
  drives: DriveRecord[],
  plays: PlayRecord[],
  starters: StartersCache,
) => ({
  game: {
    ...record,
    scoreA: simulation.scoreA,
    scoreB: simulation.scoreB,
    winnerId: simulation.winner?.id ?? null,
    resultA: simulation.resultA,
    resultB: simulation.resultB,
    overtime: simulation.overtime,
    quarter: simulation.quarter,
    clockSecondsLeft: simulation.clockSecondsLeft,
  } satisfies GameRecord,
  detail: buildGameDetail(
    record.id,
    record.year,
    drives,
    plays,
    createGameLogsFromPlays(simulation, plays, starters),
  ),
});

export const finalizeGameSimulation = async (params: {
  league: LeagueState;
  record: GameRecord;
  simGame: SimGame;
  driveRecords: DriveRecord[];
  playRecords: PlayRecord[];
  starters: StartersCache;
  playersById: Map<number, PlayerRecord>;
  preRecordA: string;
  preRecordB: string;
}) => {
  const {
    league,
    record,
    simGame,
    driveRecords,
    playRecords,
    starters,
    playersById,
    preRecordA,
    preRecordB,
  } = params;

  const { game: updatedRecord, detail } = buildCompletedGame(
    record, simGame, driveRecords, playRecords, starters,
  );
  const oddsContext = await loadOddsContext();
  updateTeamRecords([simGame], league.teams, oddsContext);

  const teamsById = new Map(league.teams.map(team => [team.id, team]));
  const allGames = await getAllGames();
  const games = allGames.map(game => game.id === updatedRecord.id ? updatedRecord : game);
  const storedDetails = await getGameDetailsByYear(league.info.currentYear);
  const seasonDetails = [
    ...storedDetails.filter(entry => entry.gameId !== detail.gameId),
    detail,
  ];
  const story = generateGameNews(extractGameStoryFacts({
    game: updatedRecord,
    detail,
    teamsById,
    playersById,
    games,
  })).item;
  const rankings = completeRankingsForWeek(league, games, seasonDetails, teamsById);

  await commitSimulationBatch({
    league,
    games: rankings.completed ? games : [updatedRecord],
    details: [detail],
    newsItems: rankings.story ? [story, rankings.story] : [story],
  });
  await handleSpecialWeeks(league, oddsContext);

  league.teams.forEach(team => (team.record = formatRecord(team)));
  await saveLeague(league);

  const gameData = buildGameData(updatedRecord, teamsById, story);
  gameData.teamA.record = preRecordA;
  gameData.teamB.record = preRecordB;

  return {
    drives: buildDriveResponse(driveRecords, playRecords, teamsById),
    game: gameData,
  };
};

export const advanceWeeks = async (destWeek: number) => {
  const league = await loadLeague();
  if (!league) throw new Error('No league found. Start a new game.');
  if (league.info.stage !== 'season' || !league.scheduleBuilt || !league.simInitialized) {
    throw new Error('Start the season before advancing weeks.');
  }
  await requireCurrentRoster(league);

  const teamsById = new Map(league.teams.map(team => [team.id, team]));
  const starters = await buildStartersCache(league.teams);
  const playersById = await loadPlayersMap(league.teams);

  const seasonDetails = await getGameDetailsByYear(league.info.currentYear);
  const oddsContext = await loadOddsContext();

  while (league.info.currentWeek < destWeek) {
    const weekGames = (await getGamesByWeek(league.info.currentWeek)).filter(
      game => game.year === league.info.currentYear
    );
    const gamesByTeam = new Map<number, GameRecord[]>();
    weekGames.forEach(game => {
      const listA = gamesByTeam.get(game.teamAId) ?? [];
      listA.push(game);
      gamesByTeam.set(game.teamAId, listA);
      const listB = gamesByTeam.get(game.teamBId) ?? [];
      listB.push(game);
      gamesByTeam.set(game.teamBId, listB);
    });
    gamesByTeam.forEach((games, teamId) => {
      if (games.length > 1) {
        console.warn(
          `[sim debug] team ${teamId} has ${games.length} games in week ${league.info.currentWeek}:`,
          games.map(game => ({ id: game.id, week: game.weekPlayed, teamAId: game.teamAId, teamBId: game.teamBId, name: game.name }))
        );
      }
    });
    const completed = weekGames.filter(game => game.winnerId === null).map(record => {
      const simulation = hydrateGame(record, teamsById);
      const drives = simGame(simulation, starters);
      return {
        simulation,
        ...buildCompletedGame(
          record,
          simulation,
          drives.map(drive => drive.record),
          drives.flatMap(drive => drive.plays),
          starters,
        ),
      };
    });

    if (completed.length) {
      updateTeamRecords(completed.map(({ simulation }) => simulation), league.teams, oddsContext);
    }

    const weekDetails = completed.map(({ detail }) => detail);
    seasonDetails.push(...weekDetails);
    const futureGames = await getAllGames();
    const updatedById = new Map(completed.map(({ game }) => [game.id, game]));
    futureGames.forEach(game => {
      const updated = updatedById.get(game.id);
      if (updated) Object.assign(game, updated);
    });
    const rankings = completeRankingsForWeek(
      league,
      futureGames,
      seasonDetails,
      teamsById,
    );

    if (completed.length || rankings.completed) {
      const newsItems: NewsItem[] = completed.map(({ game, detail }) =>
        generateGameNews(extractGameStoryFacts({
          game,
          detail,
          teamsById,
          playersById,
          games: futureGames,
        })).item);
      if (rankings.story) newsItems.push(rankings.story);
      await commitSimulationBatch({
        league,
        games: futureGames,
        details: weekDetails,
        newsItems,
      });
    }
    if (weekGames.length && weekGames.every(game =>
      (updatedById.get(game.id) ?? game).winnerId !== null)) {
      await handleSpecialWeeks(league, oddsContext);
    }

    league.info.currentWeek += 1;
  }

  await saveLeague(league);
};
