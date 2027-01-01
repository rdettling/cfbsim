import {
  getGamesByTeam,
  getGamesByYear,
  getAllHistoricalPlayers,
  getPlayerSeasonsByYear,
  getGameDetail,
  getGameDetailsByYear,
  getGameById,
} from '../../../../db/simRepo';
import { getGameNews } from '../../../../db/newsRepo';
import {
  getHistoricalGamesForTeam,
  getHistoricalGamesIndex,
} from '../../../../db/baseData';
import type { GameRecord, PlayerRecord } from '../../../../types/db';
import type { Team } from '../../../../types/domain';
import { GameDataIntegrityError } from '../../../../db/gameDataIntegrityError';
import { loadLeaguePlayersSnapshot } from '../../../../db/leagueRepo';
import { buildDriveResponse } from '../../../sim/engine';
import { canStartLiveGame } from '../../../sim/liveGameEligibility';
import {
  buildLastFiveGamesForTeam,
  buildTeamStatsAndRanks,
  buildTopStartersForTeam,
} from '../../utils/gamePreview';
import { buildGameResultSummary, buildPreviousMatchups } from '../../utils/gameResult';
import { buildLeagueNavigationEnvelope } from '../navigationEnvelope';
import { flattenGameDetail } from '../../gameDetails';

const loadResultDetail = async (
  game: GameRecord,
  teamsById: Map<number, Team>,
  players: PlayerRecord[],
) => {
  const detail = await getGameDetail(game.id);
  if (!detail || detail.year !== game.year) {
    throw new GameDataIntegrityError(
      'INVALID_GAME_DETAIL_RECORD',
      `Completed game ${game.id} has no matching box score.`,
    );
  }

  const { drives, plays, logs } = flattenGameDetail(detail);
  const [historicalPlayers, playerSeasons] = await Promise.all([
    getAllHistoricalPlayers(),
    getPlayerSeasonsByYear(game.year),
  ]);
  const seasonsByPlayer = new Map(playerSeasons.map(season => [season.playerId, season]));
  const resultPlayers = [
    ...players.map(player => {
      const season = seasonsByPlayer.get(player.id);
      return season ? { ...player, teamId: season.teamId, pos: season.position } : player;
    }),
    ...historicalPlayers.flatMap(player => {
      const season = seasonsByPlayer.get(player.id);
      return season ? [{ ...player, teamId: season.teamId, pos: season.position }] : [];
    }),
  ];
  return {
    resultSummary: buildGameResultSummary(game, detail.teamStats, logs, resultPlayers),
    drives: buildDriveResponse(drives, plays, teamsById),
  };
};

export const loadGame = async (gameId: number) => {
  const { league, players } = await loadLeaguePlayersSnapshot();

  const record = await getGameById(gameId);
  if (!record) {
    throw new Error('Game not found.');
  }

  const teamsById = new Map(league.teams.map(team => [team.id, team]));
  const teamA = teamsById.get(record.teamAId);
  const teamB = teamsById.get(record.teamBId);
  if (!teamA || !teamB) {
    throw new Error('Game teams not found.');
  }

  const [simulatedGames, historicalIndex, story] = await Promise.all([
    getGamesByTeam(teamA.id),
    getHistoricalGamesIndex(),
    getGameNews(record.id),
  ]);
  const historicalTeamGames = historicalIndex.years.some(
    year => year < league.info.startYear && year < record.year,
  )
    ? (await getHistoricalGamesForTeam(teamA.name)).games
    : [];
  const game = {
    id: record.id,
    label: record.baseLabel,
    name: record.name,
    weekPlayed: record.weekPlayed,
    year: record.year,
    teamA,
    teamB,
    homeTeamId: record.homeTeamId,
    awayTeamId: record.awayTeamId,
    neutralSite: record.neutralSite,
    venue: record.venue,
    rankATOG: record.rankATOG,
    rankBTOG: record.rankBTOG,
    spreadA: record.spreadA,
    spreadB: record.spreadB,
    moneylineA: record.moneylineA,
    moneylineB: record.moneylineB,
    winProbA: record.winProbA,
    winProbB: record.winProbB,
    winnerId: record.winnerId,
    scoreA: record.scoreA ?? 0,
    scoreB: record.scoreB ?? 0,
    resultA: record.resultA ?? '',
    resultB: record.resultB ?? '',
    overtime: record.overtime ?? 0,
    story,
  };

  const common = {
    ...buildLeagueNavigationEnvelope(league),
    game,
    previousMatchups: buildPreviousMatchups({
      targetGame: record,
      simulatedGames,
      historicalGames: historicalTeamGames,
      dynastyStartYear: league.info.startYear,
      teamBName: teamB.name,
    }),
  };

  if (record.winnerId === null) {
    const [seasonGames, seasonDetails] = await Promise.all([
      getGamesByYear(record.year),
      getGameDetailsByYear(record.year),
    ]);
    const pregameGames = seasonGames.filter(candidate =>
      candidate.winnerId !== null && candidate.weekPlayed < record.weekPlayed,
    );
    const pregameGameIds = new Set(pregameGames.map(candidate => candidate.id));
    const pregamePlays = seasonDetails
      .filter(detail => pregameGameIds.has(detail.gameId))
      .flatMap(detail => flattenGameDetail(detail).plays);
    const { gamesByTeamId, teamStatsById, ranksByTeamId } = buildTeamStatsAndRanks(
      league.teams, pregameGames, pregamePlays,
    );
    const teamPreview = (teamId: number) => ({
      gamesPlayed: gamesByTeamId.get(teamId) ?? 0,
      stats: teamStatsById.get(teamId)!,
      ranks: ranksByTeamId.get(teamId)!,
      topStarters: buildTopStartersForTeam(teamId, players),
      lastFiveGames: buildLastFiveGamesForTeam(teamId, pregameGames, teamsById),
    });
    const liveSimMode = canStartLiveGame(league, record)
      ? (common.team.id === teamA.id || common.team.id === teamB.id ? 'play' as const : 'watch' as const)
      : null;

    return {
      ...common,
      kind: 'preview' as const,
      liveSimMode,
      preview: { teamA: teamPreview(teamA.id), teamB: teamPreview(teamB.id) },
    };
  }

  return { ...common, kind: 'result' as const, ...await loadResultDetail(record, teamsById, players) };
};
