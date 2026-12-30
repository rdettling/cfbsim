import type { Team } from '../../types/domain';
import type { LeagueState } from '../../types/league';
import type { GameRecord } from '../../types/db';
import {
  BOWL_WEEK,
  CONFERENCE_CHAMPIONSHIP_WEEK,
  PLAYOFF_ROUNDS,
  getPlayoffSelectionWeek,
  resolvePlayoffParticipant,
} from '../league/postseason';
import { rivalryKey } from '../rivalryScheduling';
import { REGULAR_SEASON_WEEKS } from '../schedule/constants';
import { registerMatchup } from '../schedule/matchups';
import { buildBaseLabel } from '../utils/gameLabels';
import { buildOddsFields, loadOddsContext } from '../odds';
import { nextId } from './ids';
import { buildWatchability } from './games';
import {
  getAllGames,
  getGameDetailsByYear,
  getGamesByWeek,
  saveGamesAndLeague,
} from '../../db/simRepo';
import { buildPlayoffSelection } from '../league/utils/playoffSelection';
import { buildResumeComparisonSnapshot } from '../league/utils/resumeComparison';
import { buildBowlMatchups, getExpandedCfpBowlNames, getExpandedCfpVenue } from '../league/utils/bowlSelection';
import {
  buildConferenceStandings,
  freezeConferenceStandings,
  resolveConferenceChampion,
} from '../league/utils/standings';
import { generatePlayoffFieldNews } from '../news/rankings';
import { finalizeCompletedSeasonIfReady } from './seasonCompletion';

const setBowls = async (
  league: LeagueState,
  oddsContext: Awaited<ReturnType<typeof loadOddsContext>>
) => {
  const playoffTeams = league.seasonSettings.playoff.teams;
  const existing = (await getGamesByWeek(BOWL_WEEK)).filter(
    game => game.year === league.info.currentYear
  );
  if (existing.some(game => game.gameType === 'bowl')) {
    return;
  }

  const playoffTeamIds = new Set<number>(league.playoff.seeds);
  const matchups = buildBowlMatchups({
    teams: league.teams,
    playoffTeamIds,
    year: league.info.currentYear,
    playoffTeams,
    requireEligibility: true,
  });
  if (!matchups.length) return;

  const gamesToCreate = matchups.map(({ name, teamA, teamB }) =>
    createGameRecord(league, teamA, teamB, BOWL_WEEK, name, oddsContext, {
      neutralSite: true,
      gameType: 'bowl',
    })
  );

  await saveGamesAndLeague(gamesToCreate, league);
};

const createGameRecord = (
  league: LeagueState,
  teamA: Team,
  teamB: Team,
  weekPlayed: number,
  name: string,
  oddsContext: Awaited<ReturnType<typeof loadOddsContext>>,
  options: {
    gameType: import('../../types/news').GameType;
    neutralSite?: boolean;
    homeTeam?: Team | null;
    awayTeam?: Team | null;
  },
) => {
  const neutralSite = options?.neutralSite ?? true;
  const homeTeam = neutralSite ? null : options?.homeTeam ?? teamA;
  const awayTeam = neutralSite ? null : options?.awayTeam ?? teamB;
  const oddsFields = buildOddsFields(teamA, teamB, homeTeam, neutralSite, oddsContext);

  const record: GameRecord = {
    id: nextId(league, 'game'),
    teamAId: teamA.id,
    teamBId: teamB.id,
    homeTeamId: homeTeam?.id ?? null,
    awayTeamId: awayTeam?.id ?? null,
    neutralSite,
    venue: null,
    winnerId: null,
    baseLabel: buildBaseLabel(teamA, teamB, name),
    name,
    gameType: options.gameType,
    rivalryKey: null,
    ...oddsFields,
    weekPlayed,
    year: league.info.currentYear,
    rankATOG: teamA.ranking,
    rankBTOG: teamB.ranking,
    resultA: null,
    resultB: null,
    overtime: 0,
    quarter: 1,
    clockSecondsLeft: 900,
    scoreA: null,
    scoreB: null,
    watchability: 0,
  };
  record.watchability = buildWatchability(record, league.teams.length);
  registerMatchup(teamA, teamB);
  return record;
};

const getPostseasonSelectionContext = (
  league: LeagueState,
  teamsById: Map<number, Team>,
  games: GameRecord[],
) => {
  const champions: Team[] = [];
  for (const conference of league.conferences) {
    if (conference.confName === 'Independent') continue;
    const conferenceTeams = league.teams.filter(
      team => team.conference === conference.confName,
    );
    const standings = buildConferenceStandings({
      teams: conferenceTeams,
      games,
      year: league.info.currentYear,
      finalStandings: conference.finalStandings,
    });
    const champion = resolveConferenceChampion({ conference, standings, games });
    if (!champion) continue;
    if (champion.status !== 'actual') return null;
    champions.push(teamsById.get(champion.team.id) ?? champion.team);
  }

  champions.sort((a, b) => a.ranking - b.ranking);
  return {
    champions,
    selection: buildPlayoffSelection(league, champions),
  };
};

const applyPlayoffCommitteeRankings = (orderedTeams: Team[]) => {
  orderedTeams.forEach((team, index) => {
    team.last_rank = team.ranking;
    team.ranking = index + 1;
  });
};

const setConferenceChampionships = async (
  league: LeagueState,
  oddsContext: Awaited<ReturnType<typeof loadOddsContext>>,
  weekOverride?: number
) => {
  const conferences = league.conferences.filter(
    conference => conference.confName !== 'Independent',
  );
  if (conferences.every(conference =>
    conference.championship !== null && conference.finalStandings !== null)) return;
  if (conferences.some(conference =>
    conference.championship !== null || conference.finalStandings !== null)) {
    throw new Error('Conference championship state is only partially initialized.');
  }
  const conferenceTeams = conferences.map(conference => ({
    conference,
    teams: league.teams.filter(team => team.conference === conference.confName),
  }));
  const invalid = conferenceTeams.find(entry => entry.teams.length < 2);
  if (invalid) {
    throw new Error(`${invalid.conference.confName} requires at least two teams for its championship.`);
  }
  const games = await getAllGames();
  const regularSeasonGames = games.filter(game =>
    game.year === league.info.currentYear &&
    game.gameType === 'regular_season' &&
    game.weekPlayed <= REGULAR_SEASON_WEEKS,
  );
  if (
    regularSeasonGames.some(game => game.winnerId === null) ||
    league.info.lastRankingsWeek !== REGULAR_SEASON_WEEKS
  ) return;

  const selections = conferenceTeams.map(({ conference, teams }) => {
    const standings = buildConferenceStandings({
      teams,
      games,
      year: league.info.currentYear,
    });
    return {
      conference,
      standings: freezeConferenceStandings(league.info.currentYear, standings),
      teamA: standings[0]?.team,
      teamB: standings[1]?.team,
    };
  });
  const gamesToCreate: GameRecord[] = [];
  selections.forEach(({ conference, standings, teamA, teamB }) => {
    if (!teamA || !teamB) {
      throw new Error(`${conference.confName} championship participants are unavailable.`);
    }
    const game = createGameRecord(
      league,
      teamA,
      teamB,
      weekOverride ?? CONFERENCE_CHAMPIONSHIP_WEEK,
      `${conference.confName} championship`,
      oddsContext,
      { neutralSite: true, gameType: 'conference_championship' }
    );
    conference.championship = game.id;
    conference.finalStandings = standings;
    gamesToCreate.push(game);
  });

  if (gamesToCreate.length) await saveGamesAndLeague(gamesToCreate, league);
};

export const handleSpecialWeeks = async (
  league: LeagueState,
  oddsContext: Awaited<ReturnType<typeof loadOddsContext>>,
) => {
  const { currentWeek, currentYear } = league.info;
  const currentWeekGames = (await getGamesByWeek(currentWeek)).filter(
    game => game.year === currentYear,
  );
  if (currentWeekGames.some(game => game.winnerId === null)) return;

  const format = league.seasonSettings.playoff.teams;
  if (currentWeek === REGULAR_SEASON_WEEKS && format !== 24) {
    await setConferenceChampionships(league, oddsContext);
    return;
  }
  const selectionWeek = getPlayoffSelectionWeek(format);
  if (currentWeek < selectionWeek) return;
  if (currentWeek === selectionWeek && league.playoff.seeds.length === format) {
    await setBowls(league, oddsContext);
  }
  const rounds = PLAYOFF_ROUNDS[format];
  const roundIndex = rounds.findIndex(round =>
    round.matchups.some(({ slot }) => league.playoff[slot] === undefined),
  );
  if (roundIndex < 0) {
    await finalizeCompletedSeasonIfReady(league);
    return;
  }
  const roundCreationWeek = roundIndex === 0 ? selectionWeek : CONFERENCE_CHAMPIONSHIP_WEEK + roundIndex;
  if (currentWeek < roundCreationWeek || (roundIndex === 0 && currentWeek !== selectionWeek)) return;

  const { matchups, gameType, label, neutralSite } = rounds[roundIndex];
  if (matchups.some(({ slot }) => league.playoff[slot] !== undefined)) {
    throw new Error('Playoff round is only partially initialized.');
  }
  const games = await getAllGames();
  const gamesById = new Map(games.map(game => [game.id, game]));
  const teamsById = new Map(league.teams.map(team => [team.id, team]));
  let fieldStory;
  if (roundIndex === 0) {
    const conferences = league.conferences.filter(conference => conference.confName !== 'Independent');
    if (format === 24) {
      if (league.info.lastRankingsWeek !== REGULAR_SEASON_WEEKS) return;
      for (const conference of conferences) {
        conference.finalStandings = freezeConferenceStandings(currentYear, buildConferenceStandings({
          teams: league.teams.filter(team => team.conference === conference.confName),
          games,
          year: currentYear,
        }));
      }
    } else if (conferences.some(({ championship }) =>
      championship === null || !gamesById.get(championship)?.winnerId,
    )) return;
    const context = getPostseasonSelectionContext(league, teamsById, games);
    if (!context) return;
    const { champions, selection } = context;
    const field = selection.order.slice(0, format);
    if (field.length !== format) return;
    if (league.resumeSnapshot === null) {
      league.resumeSnapshot = buildResumeComparisonSnapshot({
        league,
        games,
        details: await getGameDetailsByYear(currentYear),
        selection,
        championIds: new Set(champions.map(team => team.id)),
      });
    }
    if (format === 12) applyPlayoffCommitteeRankings(selection.order);
    league.playoff.seeds = field.map(team => team.id);
    fieldStory = generatePlayoffFieldNews({
      year: currentYear,
      week: CONFERENCE_CHAMPIONSHIP_WEEK,
      selectedTeamIds: league.playoff.seeds,
      teamsById,
    }).item;
  }

  const winners = new Map(rounds.slice(0, roundIndex).flatMap(round =>
    round.matchups.flatMap(({ slot }) => {
      const gameId = league.playoff[slot];
      const winnerId = gameId === undefined ? null : gamesById.get(gameId)?.winnerId;
      return winnerId == null ? [] : [[slot, winnerId] as const];
    }),
  ));
  const participants = matchups.map(({ participants }) => participants.map(participant => {
    const teamId = resolvePlayoffParticipant(participant, league.playoff.seeds, winners);
    return teamId === undefined ? undefined : teamsById.get(teamId);
  }));
  if (participants.some(([home, away]) => !home || !away)) return;

  const week = Math.max(BOWL_WEEK, currentWeek === roundCreationWeek ? currentWeek + 1 : currentWeek);
  const bowls = format === 24 ? getExpandedCfpBowlNames(currentYear) : null;
  const bowlNames = gameType === 'playoff_quarterfinal' ? bowls?.quarterfinals
    : gameType === 'playoff_semifinal' ? bowls?.semifinals
      : undefined;
  const gamesToCreate = participants.map(([home, away], index) => {
    const game = createGameRecord(
      league, home!, away!, week, bowlNames?.[index] ?? label, oddsContext, { neutralSite, gameType },
    );
    if (bowls && (bowlNames || gameType === 'national_championship')) {
      game.venue = getExpandedCfpVenue(currentYear, bowlNames?.[index]);
    }
    return game;
  });
  if (format === 24 && roundIndex === 0) {
    const army = league.teams.find(team => team.name === 'Army');
    const navy = league.teams.find(team => team.name === 'Navy');
    if (army && navy) {
      const game = createGameRecord(
        league, army, navy, CONFERENCE_CHAMPIONSHIP_WEEK, 'Army–Navy', oddsContext,
        { neutralSite: true, gameType: 'postseason_rivalry' },
      );
      game.rivalryKey = rivalryKey(army.name, navy.name);
      gamesToCreate.push(game);
    }
  }
  matchups.forEach(({ slot }, index) => {
    league.playoff[slot] = gamesToCreate[index].id;
  });
  await saveGamesAndLeague(gamesToCreate, league, fieldStory ? [fieldStory] : undefined);
  if (currentWeek === selectionWeek) await setBowls(league, oddsContext);
  await finalizeCompletedSeasonIfReady(league);
};
