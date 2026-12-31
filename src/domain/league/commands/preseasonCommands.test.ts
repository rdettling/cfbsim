import { readFileSync } from 'node:fs';
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearBaseDataCache } from '../../../db/baseData';
import { getDb } from '../../../db/db';
import { assertCurrentLeagueState } from '../../../db/leagueStateValidation';
import type { GameRecord } from '../../../types/db';
import type {
  LeagueState,
  StartNewLeagueInput,
} from '../../../types/league';
import {
  buildTestLeague,
  buildTestPlayer,
  buildTestSeasonMemory,
  buildTestSeasonTeamSnapshot,
  TEST_BETTING_ODDS_DATA,
  TEST_NAMES_DATA,
  TEST_STATES_DATA,
} from '../../../test/fixtures';
import { applyRealignmentAndPlayoff } from '../offseason';
import { initializeSeason } from './season';
import { changePreseasonStep } from './changePreseasonStep';
import { advanceWeeks } from '../../sim/orchestrator';
import { initializeRecruiting } from './recruiting';
import { setPreseasonStarters } from './setPreseasonStarters';
import { loadPreseasonLineup } from '../loaders/season/loadPreseasonLineup';
import { loadRosterProgression } from '../loaders/loadRosterProgression';
import { loadHomeData } from '../loaders/season/loadHomeData';
import { loadNewLeagueData } from '../loaders/season/loadNewLeagueData';
import { loadPlayer } from '../loaders/team/loadPlayer';
import { loadDashboard } from '../loaders/season/loadDashboard';
import { loadNonCon } from '../loaders/season/loadNonCon';
import { listAvailableOpponents } from '../loaders/season/listAvailableOpponents';
import { loadTeamSchedule } from '../loaders/season/loadTeamSchedule';
import { loadWeekSchedule } from '../loaders/season/loadWeekSchedule';
import { loadGame } from '../loaders/season/loadGame';
import { startNewLeague } from './startNewLeague';
import { scheduleNonConGame } from './scheduleNonConGame';
import {
  dismissPendingRivalry,
  removePreseasonGame,
} from './preseasonScheduleRemoval';
import { validateNewLeagueConferencePlan } from '../../conferencePlan';
import { generateRandomSeed } from '../../utils/randomSeed';

vi.mock('../../utils/randomSeed', () => ({
  generateRandomSeed: vi.fn(),
}));

const yearData = (teams: 2 | 4 | 12 = 12, year = 2025) => ({
  year,
  playoff: {
    teams: teams,
    selection: { type: 'at-large' },
    seeding: { type: 'straight' },
  },
  conferences: {
    'Test Conference': {
      games: 0,
      teams: ['Test State'],
    },
  },
  independents: [],
  results: null,
});

const baseResponses = () =>
  new Map<string, unknown>([
    ['/data/seasons/index.json', { years: ['2025', '2024'] }],
    ['/data/seasons/2025.json', yearData(12)],
    ['/data/seasons/2024.json', yearData(4, 2024)],
    [
      '/data/historical-games/index.json',
      {
        source: 'CollegeFootballData.com',
        years: [],
      },
    ],
    [
      '/data/prestige_config.json',
      { 1: 0, 2: 0, 3: 0, 4: 100, 5: 0, 6: 0, 7: 0 },
    ],
    [
      '/data/history.json',
      {
        years: [2025, 2024],
        conf_index: { 'Test Conference': 0 },
        teams: {},
      },
    ],
    [
      '/data/teams.json',
      {
        teams: {
          'Test State': {
            mascot: 'Testers',
            abbreviation: 'TST',
            ceiling: 7,
            floor: 1,
            colorPrimary: '#123456',
            colorSecondary: '#ffffff',
            city: 'Test City',
            state: 'TS',
            stadium: 'Test Stadium',
          },
        },
      },
    ],
    ['/data/conferences.json', { 'Test Conference': 'Test Conference' }],
    [
      '/data/names.json',
      TEST_NAMES_DATA,
    ],
    ['/data/states.json', TEST_STATES_DATA],
    ['/data/rivalries.json', { rivalries: [] }],
    ['/data/betting_odds.json', TEST_BETTING_ODDS_DATA],
  ]);

let responses = baseResponses();

const resetDatabase = async () => {
  const db = await getDb();
  const stores = [
    'baseData',
    'league',
    'recruiting',
    'players',
    'games',
    'gameDetails',
    'newsItems',
    'playerSeasons',
    'historicalPlayers',
    'playerOrigins',
    'seasonMemories',
  ] as const;
  const tx = db.transaction([...stores], 'readwrite');
  await Promise.all(stores.map(store => tx.objectStore(store).clear()));
  await tx.done;
};

const snapshotSave = async () => {
  const db = await getDb();
  return {
    league: await db.getAll('league'),
    recruiting: await db.getAll('recruiting'),
    players: await db.getAll('players'),
    games: await db.getAll('games'),
    drives: await db.getAll('gameDetails'),
    newsItems: await db.getAll('newsItems'),
    plays: await db.getAll('playerSeasons'),
    gameLogs: await db.getAll('historicalPlayers'),
    seasonMemories: await db.getAll('seasonMemories'),
  };
};

const buildOldGame = (): GameRecord => ({
  id: 99,
  teamAId: 1,
  teamBId: 2,
  homeTeamId: 1,
  awayTeamId: 2,
  neutralSite: false,
  venue: null,
  winnerId: 1,
  baseLabel: 'Old game',
  name: null,
  spreadA: '-3',
  spreadB: '+3',
  moneylineA: '-150',
  moneylineB: '+130',
  winProbA: 0.6,
  winProbB: 0.4,
  weekPlayed: 1,
  year: 2025,
  rankATOG: 1,
  rankBTOG: 2,
  resultA: 'W',
  resultB: 'L',
  overtime: 0,
  quarter: 4,
  clockSecondsLeft: 0,
  scoreA: 28,
  scoreB: 14,
  gameType: 'regular_season',
  rivalryKey: null,
  watchability: 80,
});

const seedExistingLeague = async () => {
  const db = await getDb();
  await db.put('league', {
    key: 'current',
    value: buildTestLeague('season'),
  });
  await db.put('players', buildTestPlayer({ id: 99 }));
  await db.put('games', buildOldGame());
  await db.put('gameDetails', {
    gameId: 99,
    year: 2024,
    drives: [],
    playerStats: [],
  });
  await db.put('playerSeasons', {
    year: 2024,
    playerId: 99,
    teamId: 1,
    position: 'qb',
    classYear: 'jr',
    rating: 80,
    starter: true,
    games: 1,
    pass_yards: 0,
    pass_attempts: 0,
    pass_completions: 0,
    pass_touchdowns: 0,
    pass_interceptions: 0,
    rush_yards: 5,
    rush_attempts: 1,
    rush_touchdowns: 0,
    receiving_yards: 0,
    receiving_catches: 0,
    receiving_touchdowns: 0,
    fumbles: 0,
    tackles: 0,
    sacks: 0,
    interceptions: 0,
    fumbles_forced: 0,
    fumbles_recovered: 0,
    field_goals_made: 0,
    field_goals_attempted: 0,
    extra_points_made: 0,
    extra_points_attempted: 0,
  });
  await db.put('historicalPlayers', {
    id: 100,
    first: 'Old',
    last: 'Player',
    pos: 'qb',
    stars: 3,
  });
  await db.put('seasonMemories', buildTestSeasonMemory({
    year: 2025,
    teamSnapshots: [
      buildTestSeasonTeamSnapshot({
        rating: 77,
        prestige: 3,
        record: '1-0 (0-0)',
      }),
    ],
  }));
};

const buildInput = (
  teams: 2 | 4 | 12 = 12,
): StartNewLeagueInput => ({
  teamName: 'Test State',
  year: '2025',
  conferenceSetup: { mode: 'historical' },
  playoff: {
    teams: teams,
    selection: { type: 'at-large' },
    seeding: { type: 'straight' },
  },
});

const configureRivalryLeague = () => {
  const east = Array.from({ length: 13 }, (_, index) => `East ${index + 1}`);
  const west = Array.from({ length: 13 }, (_, index) => `West ${index + 1}`);
  const names = [...east, ...west];
  responses.set('/data/seasons/2025.json', {
    ...yearData(),
    conferences: {
      East: { games: 10, teams: east },
      West: { games: 10, teams: west },
    },
  });
  responses.set('/data/teams.json', {
    teams: Object.fromEntries(names.map((name, index) => [
      name,
      {
        mascot: `Mascot ${index + 1}`,
        abbreviation: `T${index + 1}`,
        ceiling: 7,
        floor: 1,
        colorPrimary: '#123456',
        colorSecondary: '#ffffff',
        city: 'Test City',
        state: 'TS',
        stadium: 'Test Stadium',
      },
    ])),
  });
  responses.set('/data/conferences.json', { East: 'East', West: 'West' });
  responses.set('/data/rivalries.json', {
    rivalries: [
      {
        teams: ['East 1', 'West 1'],
        week: 7,
        name: 'Primary Trophy',
        site: { type: 'neutral', venue: 'Test Bowl' },
      },
      { teams: ['East 1', 'West 2'], week: 7, name: 'Rescue Trophy' },
    ],
  });
};

const rivalryInput = (): StartNewLeagueInput => ({
  teamName: 'East 1',
  year: '2025',
  conferenceSetup: { mode: 'historical' },
  playoff: {
    teams: 12,
    selection: { type: 'conference-champions', autobids: 2 },
    seeding: { type: 'straight' },
  },
});

const scheduleManualGame = (
  opponentName: string,
  week: number,
  location: 'Home' | 'Away' = 'Home',
) => scheduleNonConGame({
  opponentName,
  week,
  site: { kind: 'manual', location },
});

const scheduleRivalryGame = (opponentName: string, week: number) =>
  scheduleNonConGame({
    opponentName,
    week,
    site: { kind: 'rivalry' },
  });

beforeEach(async () => {
  responses = baseResponses();
  vi.mocked(generateRandomSeed).mockReset().mockReturnValue(12345);
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL | Request) => {
      const url = new URL(String(input), 'https://cfbsim.test').pathname;
      const value = responses.get(url);
      return new Response(
        value === undefined ? 'Not found' : JSON.stringify(value),
        {
          status: value === undefined ? 404 : 200,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    }),
  );
  await resetDatabase();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('loadHomeData', () => {
  it('loads an empty home without requesting starting-season data', async () => {
    await expect(loadHomeData()).resolves.toEqual({
      info: null,
      program: null,
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('loads the current save without requesting starting-season data', async () => {
    const db = await getDb();
    const league = buildTestLeague('season');
    await db.put('league', { key: 'current', value: league });

    const team = league.teams.find(candidate => candidate.name === league.info.team);
    expect(team).toBeDefined();
    await expect(loadHomeData()).resolves.toEqual({
      info: league.info,
      games: { last: null, current: null },
      program: {
        name: team?.name,
        record: team?.record,
        ranking: team?.ranking,
        conference: team?.confName ?? team?.conference,
        rating: team?.rating,
        colorPrimary: team?.colorPrimary,
      },
    });
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('loadNewLeagueData', () => {
  it('defaults to the first supported season', async () => {
    const data = await loadNewLeagueData();

    expect(data.selectedYear).toBe('2025');
    expect(data.preview?.playoff.teams).toBe(12);
  });

  it('keeps 2026 as the default when a newer season is available', async () => {
    responses.set('/data/seasons/index.json', { years: ['2027', '2026', '2025'] });
    responses.set('/data/seasons/2026.json', yearData(12, 2026));
    responses.set('/data/seasons/2027.json', yearData(12, 2027));

    await expect(loadNewLeagueData()).resolves.toMatchObject({
      years: ['2027', '2026', '2025'],
      selectedYear: '2026',
    });
    await expect(loadNewLeagueData('2027')).resolves.toMatchObject({
      selectedYear: '2027',
    });
  });

  it('preserves supported-year order and returns lean sorted preview records', async () => {
    const data = await loadNewLeagueData('2024');

    expect(data.years).toEqual(['2025', '2024']);
    expect(data.selectedYear).toBe('2024');
    expect(data.preview).toMatchObject({
      conferences: [
        { name: 'Test Conference', fullName: 'Test Conference' },
      ],
      teams: [
        {
          name: 'Test State',
          mascot: 'Testers',
          prestige: 4,
          conferenceName: 'Test Conference',
        },
      ],
      playoff: { teams: 4 },
    });
  });

  it('rejects a year outside the bundled index', async () => {
    await expect(loadNewLeagueData('1999')).rejects.toThrow(
      'The 1999 season is not supported.',
    );
  });

  it('rejects malformed preview data through the shared year validator', async () => {
    responses.set('/data/seasons/2024.json', {
      ...yearData(4, 2024),
      Independent: {},
    });

    await expect(loadNewLeagueData('2024')).rejects.toThrow(
      'Season 2024: season data has invalid fields',
    );
  });
});

describe('startNewLeague', () => {
  it('creates the bundled 2027 CFP season and resolves it on rollover from 2026', async () => {
    for (const path of ['seasons/index', 'seasons/2026', 'seasons/2027', 'teams', 'conferences', 'history', 'rivalries']) {
      responses.set(`/data/${path}.json`, JSON.parse(readFileSync(`public/data/${path}.json`, 'utf8')));
    }
    await clearBaseDataCache();
    const data = await loadNewLeagueData('2027');
    expect(data.preview?.playoff).toMatchObject({ teams: 24, selection: { type: 'official-cfp' }, seeding: { type: 'straight' } });
    await startNewLeague({
      teamName: 'Clemson',
      year: '2027',
      conferenceSetup: { mode: 'historical' },
      playoff: { teams: 24, selection: { type: 'official-cfp' }, seeding: { type: 'straight' } },
    });
    const db = await getDb();
    const league = (await db.get('league', 'current'))!.value;
    assertCurrentLeagueState(league);
    expect(league.info).toMatchObject({ currentYear: 2027, lastWeek: 19 });
    expect(league.teams.find(team => team.name === 'James Madison')?.conference).toBe('American');
    expect(league.seasonSettings).toMatchObject({ playoff: { teams: 24, selection: { type: 'official-cfp' }, seeding: { type: 'straight' } } });
    const army = league.teams.find(team => team.name === 'Army')!;
    const navy = league.teams.find(team => team.name === 'Navy')!;
    const games = await db.getAll('games');
    expect(games.filter(game => game.rivalryKey === 'Army::Navy')).toEqual([
      expect.objectContaining({
        teamAId: army.id, teamBId: navy.id, gameType: 'regular_season',
        weekPlayed: 14, neutralSite: true,
      }),
    ]);

    await initializeSeason(2027);
    const schedule = await db.getAll('games');
    for (const team of [army, navy]) {
      const teamGames = schedule.filter(game => game.teamAId === team.id || game.teamBId === team.id);
      expect(teamGames).toHaveLength(12);
      expect(new Set(teamGames.map(game => game.weekPlayed)).size).toBe(12);
    }

    await startNewLeague({
      teamName: 'Clemson',
      year: '2026',
      conferenceSetup: { mode: 'historical' },
      playoff: { teams: 12, selection: { type: 'at-large' }, seeding: { type: 'straight' } },
    });
    const prior = (await db.get('league', 'current'))!.value;
    assertCurrentLeagueState(prior);
    expect(prior.teams.find(team => team.name === 'James Madison')?.conference).toBe('Sun Belt');
    await applyRealignmentAndPlayoff(prior);
    expect(prior.info).toMatchObject({ currentYear: 2027, lastWeek: 19 });
    expect(prior.teams.find(team => team.name === 'James Madison')?.conference).toBe('American');
    expect(prior.seasonSettings).toMatchObject({ playoff: { teams: 24, selection: { type: 'official-cfp' }, seeding: { type: 'straight' } } });

    const customPlayoff = {
      teams: 24,
      selection: { type: 'conference-champions', autobids: 6 },
      seeding: { type: 'champions-first', count: 4 },
    } as const;
    await startNewLeague({
      teamName: 'Clemson',
      year: '2027',
      conferenceSetup: { mode: 'historical' },
      playoff: customPlayoff,
    });
    const customLeague = (await db.get('league', 'current'))!.value;
    assertCurrentLeagueState(customLeague);
    expect(customLeague.seasonSettings.playoff).toEqual(customPlayoff);
  }, 30_000);

  it('rejects the 24-team CFP when the alignment cannot supply its fixed bids', async () => {
    await expect(startNewLeague({ ...buildInput(), playoff: { teams: 24, selection: { type: 'official-cfp' }, seeding: { type: 'straight' } } }))
      .rejects.toThrow('requires at least 24 active teams');
  });

  it('locks a manual starter choice and retains the redshirted senior through recruiting', async () => {
    await startNewLeague(buildInput());
    const db = await getDb();
    const qbs = (await db.getAll('players')).filter(player => player.pos === 'qb');
    const starter = qbs.find(player => player.starter)!;
    const replacement = qbs.find(player => !player.starter)!;
    await db.put('players', { ...starter, year: 'sr', redshirtSeason: null });
    await db.put('players', { ...replacement, redshirtSeason: null });
    const expectedPlayerIds = (await loadPreseasonLineup()).positions
      .find(group => group.position === 'qb')!.players.map(player => player.id);
    const playerIds = [replacement.id, ...expectedPlayerIds.filter(id => id !== replacement.id).reverse()];
    const edit = { year: 2025, position: 'qb', playerIds, expectedPlayerIds };
    await expect(setPreseasonStarters({ ...edit, playerIds: [replacement.id] })).rejects.toThrow('Include every player');
    await setPreseasonStarters(edit);
    await expect(setPreseasonStarters(edit)).rejects.toThrow('lineup changed');
    const lineup = await loadPreseasonLineup();
    expect(lineup.positions.find(group => group.position === 'qb')?.players.map(player => player.id)).toEqual(playerIds);

    await expect(initializeSeason(2024)).rejects.toThrow('Cannot initialize');
    await expect(advanceWeeks(2)).rejects.toThrow('Start the season');
    await expect(changePreseasonStep('set_starters', 2024)).rejects.toThrow('preseason changed');
    await expect(changePreseasonStep('set_starters', 2025)).resolves.toMatchObject({
      stage: 'non_conference', route: '/noncon',
    });
    expect((await loadPreseasonLineup()).positions).toEqual([]);
    await expect(setPreseasonStarters(edit)).rejects.toThrow('during Set Starters');
    await expect(changePreseasonStep('non_conference', 2025)).resolves.toMatchObject({
      stage: 'set_starters', route: '/preseason/lineup',
    });
    const returned = (await loadPreseasonLineup()).positions.find(group => group.position === 'qb');
    expect(returned?.players.map(player => player.id)).toEqual(playerIds);
    await initializeSeason(2025);
    await expect(changePreseasonStep('non_conference', 2025)).rejects.toThrow('preseason changed');
    expect(await db.get('players', starter.id)).toMatchObject({ starter: false, redshirtSeason: null });
    expect(await db.get('players', replacement.id)).toMatchObject({ starter: true, redshirtSeason: null });

    const league = (await db.get('league', 'current'))!.value;
    assertCurrentLeagueState(league);
    expect(league.lineupOrder.qb).toEqual(playerIds);
    league.lineupOrder = {};
    league.info.currentYear = 2026;
    league.info.stage = 'progression';
    await db.put('league', { key: 'current', value: league });
    const projection = await loadRosterProgression();
    expect(projection.returning).toContainEqual(expect.objectContaining({
      id: starter.id, hasRedshirted: false, projectedClass: 'sr', projectedHasRedshirted: true,
      projectedRating: starter.rating,
    }));
    expect(await db.get('players', starter.id)).toMatchObject({ redshirtSeason: null });
    await initializeRecruiting({ expectedStage: 'progression', expectedYear: 2026, seed: 1 });
    expect(await db.get('players', starter.id)).toMatchObject({ year: 'sr', rating: starter.rating, redshirtSeason: 2025 });
  });

  it('requests a fresh schedule seed for each season initialization', async () => {
    vi.mocked(generateRandomSeed)
      .mockReturnValueOnce(101)
      .mockReturnValueOnce(202);

    await startNewLeague(buildInput());
    await changePreseasonStep('set_starters', 2025);
    await initializeSeason(2025);
    await startNewLeague(buildInput());
    await changePreseasonStep('set_starters', 2025);
    await initializeSeason(2025);

    expect(generateRandomSeed).toHaveBeenCalledTimes(2);
  });

  it('rejects malformed creation data through the shared year validator', async () => {
    responses.set('/data/seasons/2025.json', {
      ...yearData(),
      playoff: { teams: 6 },
    });

    await expect(startNewLeague(buildInput())).rejects.toThrow(
      'Season 2025: The playoff must contain 2, 4, 12, or 24 teams.',
    );
  });

  it('keeps season loaders read-only and initializes the season by command', async () => {
    await startNewLeague(buildInput());
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/data/history.json?'));
    const before = await snapshotSave();

    await loadDashboard();
    await loadTeamSchedule();
    expect(await snapshotSave()).toEqual(before);

    await changePreseasonStep('set_starters', 2025);
    await expect(initializeSeason(2025)).resolves.toMatchObject({
      stage: 'season',
      year: 2025,
      route: '/dashboard',
    });
    const db = await getDb();
    expect((await db.get('league', 'current'))?.value).toMatchObject({
      info: { stage: 'season' },
      scheduleBuilt: true,
      simInitialized: true,
    });
  });

  it('creates a custom alignment, preserves it, and builds complete schedules', async () => {
    const customTeams = Array.from(
      { length: 13 },
      (_, index) => `Team ${index + 1}`,
    );
    responses.set('/data/seasons/2025.json', {
      ...yearData(),
      conferences: {
        'Test Conference': {
          games: 12,
          teams: customTeams,
        },
      },
    });
    responses.set('/data/teams.json', {
      teams: Object.fromEntries(
        customTeams.map((name, index) => [
          name,
          {
            mascot: `Mascot ${index + 1}`,
            abbreviation: `T${index + 1}`,
            ceiling: 7,
            floor: 1,
            colorPrimary: '#123456',
            colorSecondary: '#ffffff',
            city: 'Test City',
            state: 'TS',
            stadium: 'Test Stadium',
          },
        ]),
      ),
    });

    const conferencePlan = {
      assignments: Object.fromEntries(
        customTeams.map(name => [name, 'Test Conference']),
      ),
      conferenceGames: {
        'Test Conference': { mode: 'automatic' as const },
      },
    };
    await expect(
      validateNewLeagueConferencePlan('2025', conferencePlan),
    ).resolves.toEqual({ issues: [], warnings: [] });

    await startNewLeague({
      teamName: 'Team 1',
      year: '2025',
      conferenceSetup: {
        mode: 'custom',
        plan: conferencePlan,
      },
      playoff: {
        teams: 12,
        selection: { type: 'conference-champions', autobids: 1 },
        seeding: { type: 'straight' },
      },
    });

    const db = await getDb();
    const created = (await db.get('league', 'current'))?.value as LeagueState;
    expect(created.seasonSettings.conferencePolicy).toBe('current');
    expect(created.conferences).toHaveLength(1);
    await changePreseasonStep('set_starters', 2025);
    await initializeSeason(2025);
    const games = await db.getAllFromIndex('games', 'year', 2025);
    expect((await db.getAllFromIndex('newsItems', 'year', 2025))
      .filter(item => item.type === 'preview')).toHaveLength(3);
    const counts = new Map<number, number>();
    games.forEach(game => {
      counts.set(game.teamAId, (counts.get(game.teamAId) ?? 0) + 1);
      counts.set(game.teamBId, (counts.get(game.teamBId) ?? 0) + 1);
    });
    expect([...counts.values()]).toEqual(Array(13).fill(12));
  });

  it('locks an accepted fixed rivalry and allows manual rescue of an omitted one', async () => {
    configureRivalryLeague();

    const conferencePlan = {
      assignments: Object.fromEntries([
        ...Array.from({ length: 13 }, (_, index) => [`East ${index + 1}`, 'East']),
        ...Array.from({ length: 13 }, (_, index) => [`West ${index + 1}`, 'West']),
      ]),
      conferenceGames: {
        East: { mode: 'automatic' as const },
        West: { mode: 'automatic' as const },
      },
    };
    await expect(
      validateNewLeagueConferencePlan('2025', conferencePlan),
    ).resolves.toMatchObject({
      issues: [],
      warnings: [{ teamA: 'East 1', teamB: 'West 2' }],
    });

    await startNewLeague(rivalryInput());
    await changePreseasonStep('set_starters', 2025);
    const created = await loadNonCon();
    expect(created.schedule[6]).toMatchObject({
      opponent: { name: 'West 1' },
      label: 'Primary Trophy',
      location: 'Neutral',
      venue: 'Test Bowl',
    });
    expect(created.rivalryWarnings).toMatchObject([
      { teamA: 'East 1', teamB: 'West 2', name: 'Rescue Trophy' },
    ]);

    const db = await getDb();
    const initialGames = await db.getAllFromIndex('games', 'year', 2025);
    expect(initialGames).toHaveLength(1);
    expect(initialGames[0]).toMatchObject({
      neutralSite: true,
      homeTeamId: null,
      awayTeamId: null,
      venue: 'Test Bowl',
    });
    expect((await loadTeamSchedule('East 1', 2025)).schedule[6]).toMatchObject({
      location: 'Neutral',
      venue: 'Test Bowl',
    });
    expect((await loadWeekSchedule(7)).games[0]).toMatchObject({
      neutralSite: true,
      venue: 'Test Bowl',
    });
    expect((await loadGame(initialGames[0].id)).game).toMatchObject({
      neutralSite: true,
      venue: 'Test Bowl',
    });
    await expect(scheduleRivalryGame('West 2', 7)).rejects.toThrow(
      'Week 7 already has a scheduled game.',
    );
    expect(await db.getAllFromIndex('games', 'year', 2025)).toHaveLength(1);

    await scheduleRivalryGame('West 2', 8);
    const games = await db.getAllFromIndex('games', 'year', 2025);
    expect(games).toHaveLength(2);
    expect(games.find(game => game.teamBId !== games[0].teamBId)).toMatchObject({
      weekPlayed: 8,
      name: 'Rescue Trophy',
    });
    expect((await loadNonCon()).rivalryWarnings).toEqual([]);
  });

  it('rejects an infeasible manual game without changing persisted state', async () => {
    configureRivalryLeague();
    await startNewLeague(rivalryInput());
    await changePreseasonStep('set_starters', 2025);
    const db = await getDb();
    const fixedGame = (await db.getAllFromIndex('games', 'year', 2025))[0];
    await db.put('games', {
      ...fixedGame,
      id: 999,
      weekPlayed: 6,
    });
    const gamesBefore = await db.getAllFromIndex('games', 'year', 2025);
    const leagueBefore = (await db.get('league', 'current'))?.value;

    await expect(scheduleRivalryGame('West 2', 8)).rejects.toThrow(
      'would leave the remaining schedule impossible to complete',
    );

    expect(await db.getAllFromIndex('games', 'year', 2025)).toEqual(gamesBefore);
    expect((await db.get('league', 'current'))?.value).toEqual(leagueBefore);
  });

  it('rejects stale manual selections without changing persisted state', async () => {
    configureRivalryLeague();
    await startNewLeague(rivalryInput());
    await changePreseasonStep('set_starters', 2025);
    const db = await getDb();
    const expectUnchangedRejection = async (
      opponent: string,
      week: number,
      message: string,
    ) => {
      const gamesBefore = await db.getAllFromIndex('games', 'year', 2025);
      const leagueBefore = (await db.get('league', 'current'))?.value;
      await expect(scheduleManualGame(opponent, week)).rejects.toThrow(message);
      expect(await db.getAllFromIndex('games', 'year', 2025)).toEqual(
        gamesBefore,
      );
      expect((await db.get('league', 'current'))?.value).toEqual(leagueBefore);
    };

    await expectUnchangedRejection(
      'Unknown State',
      8,
      'Unknown State is not available for scheduling.',
    );
    await expectUnchangedRejection(
      'West 2',
      15,
      'Week 15 is not available for preseason scheduling.',
    );
    await expectUnchangedRejection(
      'West 2',
      7,
      'Week 7 already has a scheduled game.',
    );
    await expectUnchangedRejection(
      'West 1',
      8,
      'West 1 is already on the schedule.',
    );
    await expectUnchangedRejection(
      'East 2',
      8,
      'East 2 is not an eligible non-conference opponent.',
    );

    const fixedGame = (await db.getAllFromIndex('games', 'year', 2025))[0];
    const league = (await db.get('league', 'current'))?.value as LeagueState;
    const east2 = league.teams.find(team => team.name === 'East 2')!;
    const west2 = league.teams.find(team => team.name === 'West 2')!;
    await db.put('games', {
      ...fixedGame,
      id: 999,
      teamAId: east2.id,
      teamBId: west2.id,
      homeTeamId: east2.id,
      awayTeamId: west2.id,
      neutralSite: false,
      weekPlayed: 8,
    });
    await expectUnchangedRejection(
      'West 2',
      8,
      'West 2 already has a game in Week 8.',
    );
    await db.delete('games', 999);

    west2.nonConfGames = west2.nonConfLimit;
    await db.put('league', { key: 'current', value: league });
    await expectUnchangedRejection(
      'West 2',
      8,
      'West 2 has no non-conference scheduling capacity remaining.',
    );

    west2.nonConfGames = 0;
    const userTeam = league.teams.find(team => team.name === 'East 1')!;
    userTeam.nonConfGames = userTeam.nonConfLimit;
    await db.put('league', { key: 'current', value: league });
    await expectUnchangedRejection(
      'West 2',
      8,
      'No non-conference scheduling capacity remains.',
    );
  });

  it('keeps other seasons out of preseason loader projections', async () => {
    configureRivalryLeague();
    await startNewLeague(rivalryInput());
    await changePreseasonStep('set_starters', 2025);

    const db = await getDb();
    const fixedGame = (await db.getAllFromIndex('games', 'year', 2025))[0];
    const league = (await db.get('league', 'current'))?.value as LeagueState;
    const west2 = league.teams.find(team => team.name === 'West 2')!;
    await db.put('games', {
      ...fixedGame,
      id: 999,
      teamBId: west2.id,
      awayTeamId: west2.id,
      weekPlayed: 8,
      year: 2024,
    });
    league.info.currentWeek = 8;
    await db.put('league', { key: 'current', value: league });

    expect((await loadNonCon()).schedule[7].opponent).toBeNull();
    expect((await listAvailableOpponents(8)).map(opponent => opponent.name)).toContain('West 2');
    expect((await loadDashboard()).curr_game?.opponent).toBeNull();
  });

  it('returns alphabetized opponent details and resolved rivalry sites', async () => {
    configureRivalryLeague();
    responses.set('/data/rivalries.json', {
      rivalries: [
        {
          teams: ['East 1', 'West 2'],
          name: 'Flexible Trophy',
          site: { type: 'neutral', venue: 'Test Bowl' },
        },
      ],
    });
    await startNewLeague(rivalryInput());
    await changePreseasonStep('set_starters', 2025);

    const opponents = await listAvailableOpponents(8);
    expect(opponents.map(opponent => opponent.name)).toEqual(
      [...opponents.map(opponent => opponent.name)].sort((left, right) => left.localeCompare(right)),
    );
    expect(opponents.find(opponent => opponent.name === 'West 2')).toMatchObject({
      conference: 'West',
      ranking: expect.any(Number),
      record: expect.any(String),
      rating: expect.any(Number),
      rivalry: { name: 'Flexible Trophy' },
      site: {
        kind: 'fixed',
        location: 'Neutral',
        venue: 'Test Bowl',
      },
    });
    expect(opponents.find(opponent => opponent.name === 'West 3')).toMatchObject({
      conference: 'West',
      rivalry: null,
      site: { kind: 'selectable' },
    });
    expect(opponents.some(opponent => opponent.name === 'East 2')).toBe(false);
  });

  it('persists manual home and away sites and applies home-field odds', async () => {
    configureRivalryLeague();
    responses.set('/data/rivalries.json', { rivalries: [] });
    await startNewLeague(rivalryInput());
    await changePreseasonStep('set_starters', 2025);
    const db = await getDb();
    const league = (await db.get('league', 'current'))?.value as LeagueState;
    const userTeam = league.teams.find(team => team.name === 'East 1')!;
    const opponent = league.teams.find(team => team.name === 'West 3')!;
    userTeam.rating = 80;
    opponent.rating = 80;
    await db.put('league', { key: 'current', value: league });

    await scheduleManualGame('West 3', 3, 'Home');
    const homeResult = await loadNonCon();
    const homeGame = (await db.getAllFromIndex('games', 'year', 2025))[0];
    expect(homeGame).toMatchObject({
      homeTeamId: userTeam.id,
      awayTeamId: opponent.id,
      neutralSite: false,
    });
    expect(homeResult.schedule[2]).toMatchObject({
      opponent: { name: 'West 3' },
      location: 'Home',
    });

    await changePreseasonStep('non_conference', 2025);
    expect((await loadNonCon()).schedule).toEqual([]);
    await expect(scheduleManualGame('West 3', 4, 'Away')).rejects.toThrow('Preseason scheduling is no longer editable.');
    await changePreseasonStep('set_starters', 2025);
    expect((await loadNonCon()).schedule).toEqual(homeResult.schedule);

    await removePreseasonGame(homeGame.id);
    await scheduleManualGame('West 3', 4, 'Away');
    const awayResult = await loadNonCon();
    const awayGame = (await db.getAllFromIndex('games', 'year', 2025))[0];
    expect(awayGame).toMatchObject({
      homeTeamId: opponent.id,
      awayTeamId: userTeam.id,
      neutralSite: false,
    });
    expect(awayGame.winProbA).toBeLessThan(homeGame.winProbA);
    expect(awayResult.schedule[3]).toMatchObject({
      opponent: { name: 'West 3' },
      location: 'Away',
    });

    await changePreseasonStep('non_conference', 2025);
    await initializeSeason(2025);
    const completedGames = await db.getAllFromIndex('games', 'year', 2025);
    expect(completedGames.find(game => game.id === awayGame.id)).toMatchObject({
      homeTeamId: opponent.id,
      awayTeamId: userTeam.id,
    });
    expect(completedGames.filter(game => game.homeTeamId === userTeam.id)).toHaveLength(6);
  });

  it('rejects site choices that do not match the opponent type', async () => {
    configureRivalryLeague();
    await startNewLeague(rivalryInput());
    await changePreseasonStep('set_starters', 2025);
    const db = await getDb();
    const gamesBefore = await db.getAllFromIndex('games', 'year', 2025);
    const leagueBefore = (await db.get('league', 'current'))?.value;

    await expect(scheduleNonConGame({
      opponentName: 'West 2',
      week: 8,
      site: { kind: 'manual', location: 'Home' },
    })).rejects.toThrow('uses a fixed rivalry site and cannot be overridden');
    await expect(scheduleNonConGame({
      opponentName: 'West 3',
      week: 8,
      site: { kind: 'rivalry' },
    })).rejects.toThrow('Choose Home or Away for this game.');

    expect(await db.getAllFromIndex('games', 'year', 2025)).toEqual(gamesBefore);
    expect((await db.get('league', 'current'))?.value).toEqual(leagueBefore);
  });

  it('reports home and away sites from the rivalry host rotation', async () => {
    configureRivalryLeague();
    responses.set('/data/rivalries.json', {
      rivalries: [{ teams: ['East 1', 'West 2'], name: 'Flexible Trophy' }],
    });
    await startNewLeague(rivalryInput());
    await changePreseasonStep('set_starters', 2025);
    const db = await getDb();
    const league = (await db.get('league', 'current'))?.value as LeagueState;
    league.rivalryHostSeeds['East 1::West 2'] = 'East 1';
    await db.put('league', { key: 'current', value: league });

    expect((await listAvailableOpponents(8)).find(opponent => opponent.name === 'West 2'))
      .toMatchObject({
        rivalry: { name: 'Flexible Trophy' },
        site: {
          kind: 'fixed',
          location: 'Home',
          venue: null,
        },
      });

    league.rivalryHostSeeds['East 1::West 2'] = 'West 2';
    await db.put('league', { key: 'current', value: league });

    expect((await listAvailableOpponents(8)).find(opponent => opponent.name === 'West 2'))
      .toMatchObject({
        rivalry: { name: 'Flexible Trophy' },
        site: {
          kind: 'fixed',
          location: 'Away',
          venue: null,
        },
      });
  });

  it('removes fixed and pending rivalries for the current season', async () => {
    configureRivalryLeague();
    responses.set('/data/rivalries.json', {
      rivalries: [
        {
          teams: ['East 1', 'West 1'],
          week: 7,
          name: 'Primary Trophy',
          site: { type: 'neutral', venue: 'Test Bowl' },
        },
        { teams: ['East 1', 'West 2'], name: 'Flexible Trophy' },
      ],
    });

    await startNewLeague(rivalryInput());
    await changePreseasonStep('set_starters', 2025);
    const created = await loadNonCon();
    expect(created.pending_rivalries).toMatchObject([
      { teamA: 'East 1', teamB: 'West 2', name: 'Flexible Trophy' },
    ]);
    const db = await getDb();
    const fixedGame = (await db.getAllFromIndex('games', 'year', 2025))[0];

    await dismissPendingRivalry('East 1', 'West 2');
    await removePreseasonGame(fixedGame.id);

    const preseason = await loadNonCon();
    expect(preseason.schedule[6].opponent).toBeNull();
    expect(preseason.pending_rivalries).toEqual([]);
    expect(await db.getAllFromIndex('games', 'year', 2025)).toEqual([]);
    const league = (await db.get('league', 'current'))?.value as LeagueState;
    expect(league.declinedRivalries).toEqual([
      'East 1::West 2',
      'East 1::West 1',
    ]);
    expect(league.teams.find(team => team.name === 'East 1')?.nonConfGames).toBe(0);
    expect(league.teams.find(team => team.name === 'West 1')?.nonConfGames).toBe(0);

    await initializeSeason(2025);
    expect((await db.get('league', 'current'))?.value).toMatchObject({
      info: { stage: 'season' },
      declinedRivalries: ['East 1::West 2', 'East 1::West 1'],
    });
  });

  it('removes manual games and restores rivalry behavior when rescheduled', async () => {
    configureRivalryLeague();
    responses.set('/data/rivalries.json', {
      rivalries: [{
        teams: ['East 1', 'West 1'],
        name: 'Flexible Trophy',
        site: { type: 'neutral', venue: 'Test Bowl' },
      }],
    });
    await startNewLeague(rivalryInput());
    await changePreseasonStep('set_starters', 2025);
    const db = await getDb();

    await scheduleRivalryGame('West 1', 3);
    let game = (await db.getAllFromIndex('games', 'year', 2025))[0];
    expect(game).toMatchObject({
      weekPlayed: 3,
      name: 'Flexible Trophy',
      neutralSite: true,
      venue: 'Test Bowl',
    });
    await removePreseasonGame(game.id);
    expect((await db.get('league', 'current'))?.value).toMatchObject({
      declinedRivalries: ['East 1::West 1'],
    });

    await scheduleRivalryGame('West 1', 4);
    const returned = await loadNonCon();
    game = (await db.getAllFromIndex('games', 'year', 2025))[0];
    expect(game).toMatchObject({
      weekPlayed: 4,
      name: 'Flexible Trophy',
      neutralSite: true,
      venue: 'Test Bowl',
    });
    expect(returned.schedule[3]).toMatchObject({
      id: `${game.id}`,
      opponent: { name: 'West 1' },
      label: 'Flexible Trophy',
      location: 'Neutral',
      venue: 'Test Bowl',
    });
    expect((await db.get('league', 'current'))?.value).toMatchObject({
      declinedRivalries: [],
    });

    await removePreseasonGame(game.id);
    responses.set('/data/rivalries.json', { rivalries: [] });
    await scheduleManualGame('West 2', 5);
    game = (await db.getAllFromIndex('games', 'year', 2025))[0];
    await removePreseasonGame(game.id);
    expect((await db.get('league', 'current'))?.value).toMatchObject({
      declinedRivalries: ['East 1::West 1'],
    });
  });

  it('rejects schedule removals outside an editable preseason', async () => {
    configureRivalryLeague();
    await startNewLeague(rivalryInput());
    await changePreseasonStep('set_starters', 2025);
    const db = await getDb();
    const game = (await db.getAllFromIndex('games', 'year', 2025))[0];
    const league = (await db.get('league', 'current'))?.value as LeagueState;

    await expect(removePreseasonGame(999_999)).rejects.toThrow(
      'The scheduled game is not available for removal.',
    );
    await db.put('games', { ...game, year: 2024 });
    await expect(removePreseasonGame(game.id)).rejects.toThrow(
      'The scheduled game is not available for removal.',
    );
    await db.put('games', game);
    const east2 = league.teams.find(team => team.name === 'East 2')!;
    const west2 = league.teams.find(team => team.name === 'West 2')!;
    const unrelated = {
      ...game,
      id: 999,
      teamAId: east2.id,
      teamBId: west2.id,
      homeTeamId: east2.id,
      awayTeamId: west2.id,
      neutralSite: false,
    };
    await db.put('games', unrelated);
    await expect(removePreseasonGame(unrelated.id)).rejects.toThrow(
      'The scheduled game is not available for removal.',
    );
    await expect(
      dismissPendingRivalry('East 1', 'West 9'),
    ).rejects.toThrow('The pending rivalry is not available for removal.');

    league.info.stage = 'season';
    league.scheduleBuilt = true;
    await db.put('league', { key: 'current', value: league });

    const gamesBefore = await db.getAllFromIndex('games', 'year', 2025);
    const leagueBefore = (await db.get('league', 'current'))?.value;
    await expect(scheduleManualGame('West 2', 8)).rejects.toThrow(
      'Preseason scheduling is no longer editable.',
    );
    expect(await db.getAllFromIndex('games', 'year', 2025)).toEqual(
      gamesBefore,
    );
    expect((await db.get('league', 'current'))?.value).toEqual(leagueBefore);
    await expect(removePreseasonGame(game.id)).rejects.toThrow(
      'Preseason scheduling is no longer editable.',
    );
    await expect(
      dismissPendingRivalry('East 1', 'West 1'),
    ).rejects.toThrow('Preseason scheduling is no longer editable.');
    expect(await db.get('games', game.id)).toEqual(game);
  });

  it.each([
    { teams: 2 as const, lastWeek: 16 },
    { teams: 4 as const, lastWeek: 17 },
    { teams: 12 as const, lastWeek: 19 },
  ])(
    'creates a reloadable $teams-team preseason league',
    async ({ teams, lastWeek }) => {
      await seedExistingLeague();
      await startNewLeague(buildInput(teams));
      const db = await getDb();
      const leagueRecord = await db.get('league', 'current');
      const league = leagueRecord?.value as LeagueState;

      expect(league.info).toMatchObject({
        stage: 'set_starters',
        team: 'Test State',
        currentYear: 2025,
        lastWeek,
      });
      expect(league.nextSeason).toEqual({ ...league.seasonSettings, postseasonPolicy: 'historical' });
      expect(league.seasonSettings).toMatchObject({
        conferencePolicy: 'historical',
        playoff: { teams: teams, selection: { type: 'at-large' }, seeding: { type: 'straight' } },
      });
      expect(league.idCounters.player).toBeGreaterThan(1);
      expect(await db.getAll('players')).not.toEqual([
        buildTestPlayer({ id: 99 }),
      ]);
      expect(await db.getAll('games')).toEqual([]);
      expect(await db.getAll('gameDetails')).toEqual([]);
      expect(await db.getAll('playerSeasons')).toEqual([]);
      expect(await db.getAll('historicalPlayers')).toEqual([]);
      const persistedPlayers = await db.getAll('players');
      const origins = await db.getAll('playerOrigins');
      expect(origins).toHaveLength(persistedPlayers.length);
      expect(origins.every(origin =>
        origin.kind === 'initial_roster' &&
        origin.acquisitionYear === 2025 &&
        origin.originalTeamId > 0
      )).toBe(true);
      const playerPage = await loadPlayer(String(persistedPlayers[0].id));
      expect(playerPage.origin).toMatchObject({
        playerId: persistedPlayers[0].id,
        kind: 'initial_roster',
        acquisitionYear: 2025,
        originalTeam: 'Test State',
      });
      expect(await db.getAll('seasonMemories')).toEqual([]);
      expect((await loadNonCon()).info).toEqual(league.info);
    },
  );

  it.each([
    {
      name: 'unsupported year',
      input: { ...buildInput(), year: '1999' },
      message: 'The 1999 season is not supported.',
    },
    {
      name: 'unknown team',
      input: { ...buildInput(), teamName: 'Missing State' },
      message: 'Missing State is not available in the 2025 season.',
    },
    {
      name: 'unsupported playoff size',
      input: {
        ...buildInput(),
        playoff: { ...buildInput().playoff, teams: 8 },
      } as unknown as StartNewLeagueInput,
      message: 'The playoff must contain 2, 4, 12, or 24 teams.',
    },
    {
      name: 'too many automatic bids',
      input: {
        ...buildInput(),
        playoff: { teams: 12, selection: { type: 'conference-champions', autobids: 11 }, seeding: { type: 'straight' } },
      } satisfies StartNewLeagueInput,
      message: 'between 1 and 10 conference champion automatic bids',
    },
    {
      name: 'top seeds without four automatic bids',
      input: {
        ...buildInput(),
        playoff: { teams: 12, selection: { type: 'conference-champions', autobids: 3 }, seeding: { type: 'champions-first', count: 4 } },
      } satisfies StartNewLeagueInput,
      message: 'cannot exceed the available byes',
    },
  ])('rejects $name without replacing the existing league', async ({ input, message }) => {
    await seedExistingLeague();
    await expect(startNewLeague(input)).rejects.toThrow(message);

    const db = await getDb();
    expect((await db.get('league', 'current'))?.value).toEqual(
      buildTestLeague('season'),
    );
    expect(await db.getAll('players')).toEqual([
      buildTestPlayer({ id: 99 }),
    ]);
    expect(await db.getAll('games')).toEqual([buildOldGame()]);
    expect(await db.getAll('gameDetails')).toHaveLength(1);
    expect(await db.getAll('playerSeasons')).toHaveLength(1);
    expect(await db.getAll('historicalPlayers')).toHaveLength(1);
  });

  it('keeps the existing league after preparation failure and succeeds on retry', async () => {
    await seedExistingLeague();
    const names = responses.get('/data/names.json');
    responses.delete('/data/names.json');

    await expect(startNewLeague(buildInput())).rejects.toThrow(
      'Failed to load /data/names.json: 404',
    );

    const db = await getDb();
    expect((await db.get('league', 'current'))?.value).toEqual(
      buildTestLeague('season'),
    );
    expect(await db.getAll('players')).toEqual([
      buildTestPlayer({ id: 99 }),
    ]);
    expect(await db.getAll('games')).toEqual([buildOldGame()]);
    expect(await db.getAll('gameDetails')).toHaveLength(1);
    expect(await db.getAll('playerSeasons')).toHaveLength(1);
    expect(await db.getAll('historicalPlayers')).toHaveLength(1);

    responses.set('/data/names.json', names);
    await expect(startNewLeague(buildInput())).resolves.toBeUndefined();
    expect((await loadNonCon()).info).toMatchObject({
      stage: 'set_starters',
      team: 'Test State',
    });
  });
});
