import { getHistoryData, getNamesData, getStatesData } from '../db/baseData';
import type { PlayerRecord } from '../types/db';
import type { Team } from '../types/domain';
import type { LeagueState } from '../types/league';
import type { HistoryData, NamesData } from '../types/baseData';
import {
  RECRUIT_STAR_COUNTS,
  type RecruitStarCounts,
} from './recruiting/config';
import { applyProgression, assignSeasonRedshirts } from './roster';
import { ROSTER } from './rosterConfig';
import { assignBootstrapClass } from './rosterBootstrapPool';
import {
  mathRandomSource,
  type RandomSource,
} from './utils/random';
import {
  recalculateTeamRatings,
  recalculateTeamStrengths,
  setStarters,
} from './rosterRatings';

const INITIAL_CLASS_COUNT = 4;
const BOOTSTRAP_HISTORY_YEARS = 4;
const ELIGIBILITY_WINDOW_YEARS = 5;

const nextPlayerId = (league: LeagueState) => {
  const id = league.idCounters.player;
  league.idCounters.player += 1;
  return id;
};

export const buildBootstrapClassTargets = () => {
  const targets = Array.from({ length: INITIAL_CLASS_COUNT }, () =>
    Object.fromEntries(
      Object.keys(ROSTER).map(position => [position, 0]),
    ) as Record<string, number>,
  );
  let classCursor = 0;
  Object.entries(ROSTER).forEach(([position, config]) => {
    const base = Math.floor(config.total / INITIAL_CLASS_COUNT);
    targets.forEach(target => {
      target[position] = base;
    });
    const remainder = config.total % INITIAL_CLASS_COUNT;
    for (let index = 0; index < remainder; index += 1) {
      targets[(classCursor + index) % INITIAL_CLASS_COUNT][position] += 1;
    }
    classCursor = (classCursor + remainder) % INITIAL_CLASS_COUNT;
  });
  return targets;
};

export const buildBootstrapTeamsForYear = (
  teams: Team[],
  historyData: HistoryData,
  startYear: number,
  entryYear: number,
) => teams.map(team => {
  const nearest = (historyData.teams[team.name] ?? [])
    .filter(([year]) => year < startYear)
    .sort(([leftYear], [rightYear]) =>
      Math.abs(leftYear - entryYear) - Math.abs(rightYear - entryYear) ||
      leftYear - rightYear,
    )[0];
  return {
    ...team,
    prestige: entryYear < startYear ? nearest?.[5] ?? team.prestige : team.prestige,
  };
});

const buildClassTargets = (teams: Team[], cycle: number) => {
  const targets = buildBootstrapClassTargets();
  return Object.fromEntries(teams.map(team => [
    team.id,
    { ...targets[(cycle + team.id) % targets.length] },
  ]));
};

const buildTeamNeeds = (teams: Team[], players: PlayerRecord[]) => {
  const counts: Record<number, Record<string, number>> = Object.fromEntries(
    teams.map(team => [
      team.id,
      Object.fromEntries(Object.keys(ROSTER).map(position => [position, 0])),
    ]),
  );
  players.forEach(player => {
    if (counts[player.teamId]?.[player.pos] !== undefined) {
      counts[player.teamId][player.pos] += 1;
    }
  });
  return Object.fromEntries(
    teams.map(team => [
      team.id,
      Object.fromEntries(
        Object.entries(ROSTER).map(([position, config]) => [
          position,
          Math.max(0, config.total - counts[team.id][position]),
        ]),
      ),
    ]),
  );
};

const recruitClass = (
  league: LeagueState,
  competitionTeams: Team[],
  rosterTeams: Team[],
  players: PlayerRecord[],
  names: NamesData,
  states: string[],
  stateWeights: number[],
  random: RandomSource,
  targets: Record<number, Record<string, number>>,
  starCounts: RecruitStarCounts = RECRUIT_STAR_COUNTS,
) => {
  const assignments = assignBootstrapClass(
    competitionTeams,
    targets,
    names,
    states,
    stateWeights,
    random,
    starCounts,
  );
  rosterTeams.forEach(team => {
    assignments[team.id].forEach(candidate => {
      players.push({
        id: nextPlayerId(league),
        teamId: team.id,
        first: candidate.first,
        last: candidate.last,
        year: 'fr',
        pos: candidate.pos,
        rating: candidate.rating_fr,
        rating_fr: candidate.rating_fr,
        rating_so: candidate.rating_so,
        rating_jr: candidate.rating_jr,
        rating_sr: candidate.rating_sr,
        stars: candidate.stars,
        starter: false,
        redshirtSeason: null,
      });
    });
  });
};

const loadSourceData = async () => {
  const names = await getNamesData();
  const stateData = await getStatesData();
  const states = Object.keys(stateData);
  if (!states.length) return { names, states: ['Unknown'], weights: [1] };
  return { names, states, weights: states.map(state => stateData[state]) };
};

export interface PrepareInitialRostersFromDataInput {
  league: LeagueState;
  historyData: HistoryData;
  names: NamesData;
  states: Record<string, number>;
  random: RandomSource;
  starCounts?: RecruitStarCounts;
}

export interface PrepareProgramEntryRostersFromDataInput
  extends Omit<PrepareInitialRostersFromDataInput, 'historyData'> {
  teams: Team[];
}

const prepareBootstrapRosters = ({
  league,
  teams,
  competitionTeamsForYear,
  year,
  names,
  states,
  random,
  starCounts,
}: PrepareProgramEntryRostersFromDataInput & {
  competitionTeamsForYear: (year: number) => Team[];
  year: number;
}) => {
  const firstPlayerId = league.idCounters.player;
  const players: PlayerRecord[] = [];
  const stateNames = Object.keys(states);
  const availableStates = stateNames.length ? stateNames : ['Unknown'];
  const stateWeights = stateNames.length
    ? stateNames.map(state => states[state])
    : [1];
  const phaseRandom = random.fork('bootstrap-cohort-phase');
  const firstFullSeason = new Map(
    teams.map(team => ({ id: team.id, order: phaseRandom.fork(team.id).next() }))
      .sort((left, right) => left.order - right.order || left.id - right.id)
      .map(({ id }, index) => [
        id,
        year - BOOTSTRAP_HISTORY_YEARS - index % ELIGIBILITY_WINDOW_YEARS,
      ]),
  );
  const classTargets = buildBootstrapClassTargets();
  const firstEntryYear = Math.min(...firstFullSeason.values()) - (INITIAL_CLASS_COUNT - 1);
  for (let entryYear = firstEntryYear; entryYear <= year; entryYear += 1) {
    const competitionTeams = competitionTeamsForYear(entryYear);
    const targets = buildClassTargets(competitionTeams, entryYear - firstEntryYear);
    const openings = buildTeamNeeds(teams, players);
    const enrolling = teams.filter(team => {
      const firstSeason = firstFullSeason.get(team.id)!;
      if (entryYear > firstSeason) {
        targets[team.id] = openings[team.id];
        return true;
      }
      const cycle = entryYear - firstSeason + INITIAL_CLASS_COUNT - 1;
      if (cycle < 0) return false;
      targets[team.id] = classTargets[(cycle + team.id) % classTargets.length];
      return true;
    });
    recruitClass(
      league, competitionTeams, enrolling, players, names, availableStates, stateWeights,
      random.fork(`bootstrap-class:${entryYear}`), targets, starCounts,
    );
    if (entryYear === year) break;

    // Offsetting the initial cohorts keeps their graduation years from lining up.
    const activeTeams = teams.filter(team => entryYear >= firstFullSeason.get(team.id)!);
    const activeIds = new Set(activeTeams.map(team => team.id));
    setStarters(activeTeams, players);
    assignSeasonRedshirts(players.filter(player => activeIds.has(player.teamId)), entryYear);
    applyProgression(players, entryYear);
  }
  setStarters(teams, players);
  // Only players alive in the finalized roster consume persistent IDs.
  players.forEach((player, index) => { player.id = firstPlayerId + index; });
  league.idCounters.player = firstPlayerId + players.length;
  return players;
};

export const prepareInitialRostersFromData = ({
  league,
  historyData,
  names,
  states,
  random,
  starCounts = RECRUIT_STAR_COUNTS,
}: PrepareInitialRostersFromDataInput) => {
  const players = prepareBootstrapRosters({
    league,
    teams: league.teams,
    year: league.info.startYear,
    competitionTeamsForYear: entryYear =>
      buildBootstrapTeamsForYear(league.teams, historyData, league.info.startYear, entryYear),
    names,
    states,
    random,
    starCounts,
  });
  recalculateTeamRatings(league.teams, players);
  return players;
};

export const prepareProgramEntryRostersFromData = ({
  league,
  teams,
  names,
  states,
  random,
  starCounts = RECRUIT_STAR_COUNTS,
}: PrepareProgramEntryRostersFromDataInput) => {
  const players = prepareBootstrapRosters({
    league,
    teams,
    year: league.info.currentYear - 1,
    competitionTeamsForYear: () => league.teams,
    names,
    states,
    random,
    starCounts,
  });
  assignSeasonRedshirts(players, league.info.currentYear - 1);
  recalculateTeamStrengths(teams, players);
  return players;
};

export const prepareProgramEntryRosters = async (
  league: LeagueState,
  teams: Team[],
) => {
  const source = await loadSourceData();
  return prepareProgramEntryRostersFromData({
    league,
    teams,
    names: source.names,
    states: Object.fromEntries(
      source.states.map((state, index) => [state, source.weights[index]]),
    ),
    random: mathRandomSource(),
  });
};

export const prepareInitialRosters = async (league: LeagueState) => {
  const [source, historyData] = await Promise.all([
    loadSourceData(),
    getHistoryData(),
  ]);
  return prepareInitialRostersFromData({
    league,
    historyData,
    names: source.names,
    states: Object.fromEntries(
      source.states.map((state, index) => [state, source.weights[index]]),
    ),
    random: mathRandomSource(),
  });
};
