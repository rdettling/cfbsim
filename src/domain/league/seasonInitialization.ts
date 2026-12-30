import { getRivalriesData } from '../../db/baseData';
import { requireCurrentRoster } from '../../db/leagueRepo';
import { commitSeasonInitialization } from '../../db/simRepo';
import type { GameRecord } from '../../types/db';
import type { LeagueState } from '../../types/league';
import type { FullGame } from '../../types/scheduleTypes';
import { buildOddsFields, loadOddsContext } from '../odds';
import {
  buildAcceptedRivalryGames,
  resolveRivalries,
  withoutPostselectionRivalry,
  withoutDeclinedRivalries,
} from '../rivalryScheduling';
import { buildFullScheduleFromExisting } from '../schedule/planner';
import { SECONDS_PER_QUARTER } from '../sim/clock';
import { buildWatchability } from '../sim/games';
import { buildBaseLabel } from '../utils/gameLabels';
import { generateRandomSeed } from '../utils/randomSeed';
import { getSeasonMemory } from '../../db/seasonMemoryRepo';
import { getGameById } from '../../db/simRepo';
import { generatePreseasonNews } from '../news/previews';
import { getCfpScheduleOptions } from './utils/cfpQualification';
import { recalculateTeamRatings } from '../rosterRatings';

const getDefendingChampionId = async (year: number) => {
  const memory = await getSeasonMemory(year - 1);
  const championshipGameId = memory?.postseason.playoff.games.natty;
  if (!championshipGameId) return null;
  const game = await getGameById(championshipGameId);
  return game?.winnerId ?? null;
};

const initializeSimulation = async (
  league: LeagueState,
  fullGames: FullGame[],
  existingGames: GameRecord[],
  preseason: LeagueState,
  starterIds: ReadonlySet<number>,
) => {
  const oddsContext = await loadOddsContext();
  const teamsById = new Map(league.teams.map(team => [team.id, team]));
  const existingRecords = existingGames.map(game => {
    const teamA = teamsById.get(game.teamAId)!;
    const teamB = teamsById.get(game.teamBId)!;
    const homeTeam = game.homeTeamId === null ? null : teamsById.get(game.homeTeamId)!;
    const record = {
      ...game,
      ...buildOddsFields(teamA, teamB, homeTeam, game.neutralSite, oddsContext),
      rankATOG: teamA.ranking,
      rankBTOG: teamB.ranking,
    };
    record.watchability = buildWatchability(record, league.teams.length);
    return record;
  });
  const newRecords: GameRecord[] = fullGames.map(game => {
    const neutralSite = game.homeTeam === null && game.awayTeam === null;
    const record: GameRecord = {
      id: league.idCounters.game++,
      teamAId: game.teamA.id,
      teamBId: game.teamB.id,
      homeTeamId: game.homeTeam?.id ?? null,
      awayTeamId: game.awayTeam?.id ?? null,
      neutralSite,
      venue: game.venue,
      winnerId: null,
      baseLabel: buildBaseLabel(game.teamA, game.teamB, game.name),
      name: game.name ?? null,
      gameType: 'regular_season',
      rivalryKey: game.rivalryKey,
      ...buildOddsFields(
        game.teamA,
        game.teamB,
        game.homeTeam,
        neutralSite,
        oddsContext,
      ),
      weekPlayed: game.weekPlayed,
      year: league.info.currentYear,
      rankATOG: game.teamA.ranking,
      rankBTOG: game.teamB.ranking,
      resultA: null,
      resultB: null,
      overtime: 0,
      quarter: 1,
      clockSecondsLeft: SECONDS_PER_QUARTER,
      scoreA: null,
      scoreB: null,
      watchability: 0,
    };
    record.watchability = buildWatchability(record, league.teams.length);
    return record;
  });

  const gameRecords = [...existingRecords, ...newRecords];
  const previews = gameRecords.length
    ? generatePreseasonNews({
        year: league.info.currentYear,
        teams: league.teams,
        games: gameRecords,
        defendingChampionId: await getDefendingChampionId(league.info.currentYear),
      }).map(generated => generated.item)
    : [];
  league.simInitialized = true;
  await commitSeasonInitialization({
    preseason,
    scheduledGameIds: new Set(existingGames.map(game => game.id)),
    starterIds,
    league,
    games: gameRecords,
    newsItems: previews,
  });
};

export const planLeagueSchedule = async (
  league: LeagueState,
  existingGames: GameRecord[],
  seed: number,
) => {
  const userTeam =
    league.teams.find(team => team.name === league.info.team) ?? league.teams[0];
  const rivalryResolution = resolveRivalries({
    teams: league.teams,
    rivalries: withoutDeclinedRivalries(
      withoutPostselectionRivalry(await getRivalriesData(), league.seasonSettings.playoff.teams),
      league.declinedRivalries,
    ),
    existingGames,
    year: league.info.currentYear,
  });
  return buildFullScheduleFromExisting(
    userTeam,
    league.teams,
    existingGames,
    {
      year: league.info.currentYear,
      seed,
      requireComplete: league.seasonSettings.conferencePolicy === 'current',
      ...getCfpScheduleOptions(league),
      requiredGames: buildAcceptedRivalryGames(
        rivalryResolution,
        league.teams,
        league,
      ),
    },
  );
};

export const initializeSeasonSchedule = async (
  league: LeagueState,
  existingGames: GameRecord[],
) => {
  const preseason = structuredClone(league);
  const players = await requireCurrentRoster(league);
  const starterIds = new Set(players.filter(player => player.starter).map(player => player.id));
  recalculateTeamRatings(league.teams, players);
  const { newGames } = await planLeagueSchedule(league, existingGames, generateRandomSeed());
  league.info.stage = 'season';
  league.scheduleBuilt = true;
  await initializeSimulation(league, newGames, existingGames, preseason, starterIds);
};
