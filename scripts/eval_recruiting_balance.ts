import { readFileSync } from 'node:fs';
import type {
  HistoryData,
  PrestigeConfig,
  TeamsData,
  SeasonData,
} from '../src/types/baseData';
import type { Conference, Team } from '../src/types/domain';
import {
  DEFAULT_NEXT_SEASON_CONFIGURATION,
  DEFAULT_SEASON_SETTINGS,
  type LeagueState,
} from '../src/types/league';
import type { NamesData } from '../src/types/baseData';
import { runRecruitingEvaluationSuite } from './evaluation/recruiting/evaluation';
import { runRecruitingEffortEvaluation } from './evaluation/recruiting/effortEvaluation';
import type { RedshirtPolicy } from './evaluation/recruiting/redshirts';
import { RECRUIT_STAR_COUNTS } from '../src/domain/recruiting/config';
import { createSeededRandom } from '../src/domain/utils/random';
import { prepareInitialRostersFromData } from '../src/domain/rosterBootstrap';
import { calculateStartingPrestiges } from '../src/domain/league/prestige';

const DEFAULT_SEED = 20260727;
const DEFAULT_SEEDS = 1;
const DEFAULT_SEASONS = 1;
const DEFAULT_REPLAY_SEEDS = 0;
const BASE_YEAR = 2025;
const START_YEAR = 2026;

const readJson = <T>(path: string) =>
  JSON.parse(
    readFileSync(new URL(path, import.meta.url), 'utf8'),
  ) as T;

const parseInteger = (
  name: string,
  value: string | undefined,
  maximum = Number.MAX_SAFE_INTEGER,
) => {
  if (
    value === undefined ||
    !/^\d+$/.test(value) ||
    Number(value) < 1 ||
    Number(value) > maximum
  ) {
    throw new Error(`${name} must be an integer from 1 through ${maximum}.`);
  }
  return Number(value);
};

const parseArguments = (arguments_: string[]) => {
  const options = {
    seed: DEFAULT_SEED,
    seeds: DEFAULT_SEEDS,
    seasons: DEFAULT_SEASONS,
    replaySeeds: DEFAULT_REPLAY_SEEDS,
    mode: 'balance' as 'balance' | 'effort',
    tiers: [1, 2, 3, 4, 5, 6, 7],
    teamName: undefined as string | undefined,
    threeStars: RECRUIT_STAR_COUNTS[3],
    twoStars: RECRUIT_STAR_COUNTS[2],
    redshirtPolicy: 'all' as RedshirtPolicy | undefined,
    redshirtQuarterbackTeam: undefined as string | undefined,
  };
  for (let index = 0; index < arguments_.length; index += 2) {
    const name = arguments_[index];
    const value = arguments_[index + 1];
    if (name === '--seed') {
      if (
        value === undefined ||
        !/^\d+$/.test(value) ||
        Number(value) > 0xffff_ffff
      ) {
        throw new Error('--seed must be an unsigned 32-bit integer.');
      }
      options.seed = Number(value);
    } else if (name === '--seeds') {
      options.seeds = parseInteger('--seeds', value);
    } else if (name === '--seasons') {
      options.seasons = parseInteger('--seasons', value);
    } else if (name === '--replay-seeds') {
      if (
        value === undefined ||
        !/^\d+$/.test(value) ||
        Number(value) > Number.MAX_SAFE_INTEGER
      ) {
        throw new Error('--replay-seeds must be a nonnegative integer.');
      }
      options.replaySeeds = Number(value);
    } else if (name === '--mode' && (value === 'balance' || value === 'effort')) {
      options.mode = value;
    } else if (name === '--tiers' && value) {
      options.tiers = [...new Set(value.split(',').map(tier => parseInteger('--tiers', tier, 7)))];
    } else if (name === '--team' && value) {
      options.teamName = value;
    } else if (name === '--three-stars') {
      options.threeStars = parseInteger('--three-stars', value);
    } else if (name === '--two-stars') {
      options.twoStars = parseInteger('--two-stars', value);
    } else if (name === '--redshirts') {
      if (value !== 'all' && value !== 'freshmen' && value !== 'none') {
        throw new Error('--redshirts requires all, freshmen, or none.');
      }
      options.redshirtPolicy = value === 'none' ? undefined : value;
    } else if (name === '--redshirt-qb-team' && value) {
      options.redshirtQuarterbackTeam = value;
    } else {
      throw new Error(`Unknown evaluation argument: ${name ?? '(missing)'}.`);
    }
  }
  if (options.teamName && options.mode !== 'effort') {
    throw new Error('--team requires effort mode.');
  }
  return options;
};

const historyRanking = (
  history: HistoryData,
  teamName: string,
  year: number,
) => {
  const row = history.teams[teamName]?.find(([rowYear]) => rowYear === year);
  if (!row) {
    throw new Error(
      `History is missing the ${year} ranking for ${teamName}.`,
    );
  }
  const [, , rank] = row;
  if (!Number.isInteger(rank) || rank < 1) {
    throw new Error(
      `History is missing the ${year} ranking for ${teamName}.`,
    );
  }
  return rank;
};

const buildLeague = (
  yearData: SeasonData,
  teamsData: TeamsData,
  history: HistoryData,
  prestigeConfig: PrestigeConfig,
) => {
  let nextTeamId = 1;
  const conferences: Conference[] = [];
  const teams: Team[] = [];
  const startingPrestiges = calculateStartingPrestiges({
    year: START_YEAR,
    teamNames: [
      ...Object.values(yearData.conferences).flatMap(conference => conference.teams),
      ...yearData.independents,
    ],
    historyData: history,
    teamsData,
    prestigeConfig,
  });
  const addConference = (
    confName: string,
    confGames: number,
    members: string[],
  ) => {
    const conferenceTeams = members.map(
      teamName => {
        const metadata = teamsData.teams[teamName];
        if (!metadata) {
          throw new Error(`Team metadata is missing for ${teamName}.`);
        }
        const team: Team = {
          id: nextTeamId++,
          name: teamName,
          abbreviation: metadata.abbreviation,
          confGames: 0,
          confLimit: confGames,
          nonConfGames: 0,
          nonConfLimit: 12 - confGames,
          prestige: startingPrestiges[teamName],
          ceiling: metadata.ceiling,
          floor: metadata.floor,
          mascot: metadata.mascot,
          city: metadata.city,
          state: metadata.state,
          stadium: metadata.stadium,
          ranking: historyRanking(history, teamName, BASE_YEAR),
          offense: 0,
          defense: 0,
          colorPrimary: metadata.colorPrimary,
          colorSecondary: metadata.colorSecondary,
          conference: confName,
          confName,
          confWins: 0,
          confLosses: 0,
          nonConfWins: 0,
          nonConfLosses: 0,
          rating: 0,
          totalWins: 0,
          totalLosses: 0,
          gamesPlayed: 0,
          record: '0-0 (0-0)',
          movement: 0,
          poll_score: 0,
          wins_over_expectation: 0,
          wins_over_expectation_per_game: 0,
          last_rank: null,
          last_game: null,
          next_game: null,
        };
        teams.push(team);
        return team;
      },
    );
    conferences.push({
      id: conferences.length + 1,
      confName,
      confFullName: confName,
      confGames,
      info: '',
      championship: null,
      finalStandings: null,
      teams: conferenceTeams,
    });
  };

  Object.entries(yearData.conferences).forEach(([confName, conference]) => {
    addConference(confName, conference.games, conference.teams);
  });
  if (yearData.independents.length) {
    addConference('Independent', 0, yearData.independents);
  }

  const league: LeagueState = {
    info: {
      currentWeek: 1,
      lastRankingsWeek: 0,
      currentYear: BASE_YEAR,
      startYear: BASE_YEAR,
      stage: 'set_starters',
      team: teams[0].name,
      lastWeek: 18,
    },
    teams,
    conferences,
    pending_rivalries: [],
    declinedRivalries: [],
    rivalryHostSeeds: {},
    lineupOrder: {},
    scheduleBuilt: false,
    simInitialized: false,
    seasonSettings: DEFAULT_SEASON_SETTINGS,
    nextSeason: DEFAULT_NEXT_SEASON_CONFIGURATION,
    playoff: { seeds: [] },
    resumeSnapshot: null,
    rosterProgression: null,
    idCounters: {
      game: 1,
      player: 1,
    },
  };
  return league;
};

const options = parseArguments(process.argv.slice(2));
const startedAt = performance.now();
const names = readJson<NamesData>('../public/data/names.json');
const states = readJson<Record<string, number>>('../public/data/states.json');
const teamsData = readJson<TeamsData>('../public/data/teams.json');
const yearData = readJson<SeasonData>('../public/data/seasons/2025.json');
const history = readJson<HistoryData>('../public/data/history.json');
const prestigeConfig = readJson<PrestigeConfig>(
  '../public/data/prestige_config.json',
);
const league = buildLeague(yearData, teamsData, history, prestigeConfig);
const redshirtQuarterbackTeam = league.teams.find(team => team.name === options.redshirtQuarterbackTeam);
if (options.redshirtQuarterbackTeam && (!redshirtQuarterbackTeam || !options.redshirtPolicy)) {
  throw new Error('--redshirt-qb-team requires a canonical team name and a redshirt policy.');
}
const recruitStarCounts = {
  ...RECRUIT_STAR_COUNTS,
  3: options.threeStars,
  2: options.twoStars,
};
const initialRankings = new Map(
  league.teams.map(team => [team.id, team.ranking]),
);
const players = prepareInitialRostersFromData({
  league,
  historyData: history,
  names,
  states,
  random: createSeededRandom(options.seed).fork('initial-rosters'),
  starCounts: recruitStarCounts,
});
league.teams.forEach(team => {
  team.ranking = initialRankings.get(team.id)!;
  team.last_rank = team.ranking;
});
league.info.currentYear = START_YEAR;

const input = {
  league,
  players,
  names,
  states,
  history,
  prestigeConfig,
  startYear: START_YEAR,
  recruitStarCounts,
  redshirtPolicy: options.redshirtPolicy,
  redshirtQuarterbackTeamId: redshirtQuarterbackTeam?.id,
};

const printReport = (report: object) => {
  console.log(JSON.stringify({
    ...report,
    redshirtPolicy: options.redshirtPolicy ?? 'none',
    ...(redshirtQuarterbackTeam && { redshirtQuarterbackTeam: redshirtQuarterbackTeam.name }),
    runtimeMs: Math.round(performance.now() - startedAt),
  }, null, 2));
};

if (options.mode === 'effort') {
  printReport(runRecruitingEffortEvaluation({
    ...input, seed: options.seed, seedCount: options.seeds, tiers: options.tiers, teamName: options.teamName,
  }));
} else {
  const report = runRecruitingEvaluationSuite({
    ...input,
    rootSeed: options.seed,
    seedCount: options.seeds,
    replaySeedCount: options.replaySeeds,
    seasonsPerSeed: options.seasons,
  });
  printReport(report);
  if (
    report.structuralViolations.length ||
    report.reproducibilityFailures ||
    report.balanceViolations.length
  ) {
    process.exitCode = 1;
  }
}
