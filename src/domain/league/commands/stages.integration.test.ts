import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDb } from '../../../db/db';
import { initializeDatabase } from '../../../db/databaseLifecycle';
import type { LeagueState } from '../../../types/league';
import {
  buildTestGameBoxScore,
  buildTestLeague,
  buildTestPlayParticipants,
  buildTestPlayer,
  buildTestTeam,
  TEST_NAMES_DATA,
  TEST_STATES_DATA,
} from '../../../test/fixtures';
import { TEST_BETTING_ODDS_DATA } from '../../../test/fixtures';
import { advanceOffseasonStage } from './stages';
import { updateNextSeasonConfiguration } from './nextSeasonConfiguration';
import { loadRecruitingSummary } from '../loaders/loadRecruitingSummary';
import { loadRealignment } from '../loaders/loadRealignment';
import { loadRosterCuts } from '../loaders/loadRosterCuts';
import { loadRosterProgression } from '../loaders/loadRosterProgression';
import { loadSeasonSummary } from '../loaders/seasonSummary';
import { loadPlayoffBracket } from '../loaders/postseason/loadPlayoffBracket';
import { loadNonCon } from '../loaders/season/loadNonCon';
import { loadGame } from '../loaders/season/loadGame';
import { loadPlayer } from '../loaders/team/loadPlayer';
import {
  FINAL_ROSTER_SIZE,
  POSITION_ORDER,
  ROSTER,
} from '../../rosterConfig';
import {
  advanceRecruitingRound,
  finalizeRecruiting,
  updateRecruitingBoard,
} from './recruiting';
import { finalizeRoster } from './rosterFinalization';
import { loadRecruitingState } from '../../../db/recruitingRepo';
import type { GameRecord } from '../../../types/db';
import { buildCompletedSeasonArtifacts } from '../memory';
import { advanceOffseasonToStage } from './offseasonFlow';
import { changePreseasonStep } from './changePreseasonStep';
import { initializeSeason } from './season';
import { loadCurrentStageRoute } from '../loaders/currentStageRoute';
import type { OffseasonFlowTarget } from '../../../constants/stages';
import { EMPTY_PLAYER_STAT_TOTALS } from '../../utils/playerStatTotals';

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

const seedFullCycle = async () => {
  const db = await getDb();
  const baseLeague = buildTestLeague('summary');
  const userTeam = baseLeague.teams[0];
  const opponent = buildTestTeam({
    id: 2,
    name: 'Opponent State',
    abbreviation: 'OPP',
    ranking: 2,
    conference: 'Test Conference',
  });
  userTeam.conference = 'Independent';
  userTeam.confName = 'Independent';
  opponent.conference = 'Independent';
  opponent.confName = 'Independent';
  const league = buildTestLeague('summary', {
    teams: [userTeam, opponent],
    conferences: [{
      ...baseLeague.conferences[0],
      confName: 'Independent',
      confFullName: 'Independent',
      teams: [userTeam, opponent],
    }],
    seasonSettings: {
      ...baseLeague.seasonSettings,
      playoff: { teams: 2, selection: { type: 'at-large' }, seeding: { type: 'straight' } },
    },
    playoff: { seeds: [userTeam.id, opponent.id], natty: 1 },
    idCounters: { game: 2, player: 3 },
  });
  const championship: GameRecord = {
    id: 1,
    teamAId: userTeam.id,
    teamBId: opponent.id,
    homeTeamId: null,
    awayTeamId: null,
    neutralSite: true,
    venue: null,
    winnerId: userTeam.id,
    baseLabel: 'National Championship',
    name: 'National Championship',
    gameType: 'national_championship',
    rivalryKey: null,
    spreadA: '-3',
    spreadB: '+3',
    moneylineA: '-150',
    moneylineB: '+130',
    winProbA: 0.6,
    winProbB: 0.4,
    weekPlayed: 16,
    year: 2025,
    rankATOG: 1,
    rankBTOG: 2,
    resultA: 'W',
    resultB: 'L',
    overtime: 0,
    quarter: 4,
    clockSecondsLeft: 0,
    scoreA: 6,
    scoreB: 0,
    watchability: 95,
  };
  const tx = db.transaction(
    ['baseData', 'league', 'players', 'games', 'gameDetails'],
    'readwrite',
  );
  await tx.objectStore('league').put({
    key: 'current',
    value: league,
  });
  await tx.objectStore('players').put(buildTestPlayer());
  await tx.objectStore('players').put(buildTestPlayer({ id: 2, teamId: 2 }));
  await tx.objectStore('games').put(championship);
  await tx.objectStore('gameDetails').put({
    gameId: championship.id,
    year: championship.year,
    drives: [{
      driveNum: 0,
      offenseId: userTeam.id,
      defenseId: opponent.id,
      startingFP: 94,
      result: 'touchdown',
      points: 6,
      scoreAAfter: 6,
      scoreBAfter: 0,
      plays: [{
        startingFP: 94,
        down: 1,
        yardsLeft: 6,
        playType: 'run',
        yardsGained: 6,
        puntYards: null,
        return: null,
        result: 'touchdown',
        text: 'Test State scored.',
        header: '1st and goal',
        scoreA: 0,
        scoreB: 0,
        call: { kind: 'scrimmage', offense: 'option', defense: 'base' },
        participants: buildTestPlayParticipants({ rusherId: 1 }),
        timing: {
          kind: 'regulation',
          start: { quarter: 4, secondsLeft: 6, running: true },
          end: { quarter: 4, secondsLeft: 0, running: false },
          elapsedSeconds: 6,
          outOfBounds: false,
          tempo: 'normal',
          eventAfter: 'end_of_regulation',
          chargedTimeoutAfter: null,
        },
      }],
    }],
    teamStats: buildTestGameBoxScore({
      rushYards: 6,
      plays: 1,
      runAttempts: 1,
      firstDowns: 1,
      redZone: { tds: 1, trips: 1 },
      timeOfPossessionSeconds: 6,
    }),
    playerStats: [{
      playerId: 1,
      ...EMPTY_PLAYER_STAT_TOTALS,
      rush_yards: 6,
      rush_attempts: 1,
      rush_touchdowns: 1,
    }],
  });

  const baseRecords = [
    {
      key: 'history',
      value: {
        years: [2024],
        conf_index: { 'Test Conference': 1 },
        teams: { 'Test State': [[2024, 1, 1, 12, 0, 4]] },
      },
    },
    {
      key: 'prestige_config',
      value: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 100 },
    },
    {
      key: 'teams',
      value: {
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
          'Entry State': {
            mascot: 'Entrants',
            abbreviation: 'ENT',
            ceiling: 6,
            floor: 1,
            colorPrimary: '#654321',
            colorSecondary: '#ffffff',
            city: 'Entry City',
            state: 'TS',
            stadium: 'Entry Stadium',
          },
          'Opponent State': {
            mascot: 'Opponents',
            abbreviation: 'OPP',
            ceiling: 5,
            floor: 1,
            colorPrimary: '#333333',
            colorSecondary: '#ffffff',
            city: 'Opponent City',
            state: 'TS',
            stadium: 'Opponent Stadium',
          },
        },
      },
    },
    { key: 'conferences', value: { 'Test Conference': 'Test Conference' } },
    { key: 'seasons:index', value: { years: ['2026', '2025'] } },
    {
      key: 'seasons:2026',
      value: {
        year: 2026,
        playoff: {
          teams: 4,
          selection: { type: 'at-large' },
          seeding: { type: 'straight' },
        },
        conferences: {
          'Test Conference': {
            games: 0,
            teams: ['Test State', 'Opponent State', 'Entry State'],
          },
        },
        independents: [],
        results: null,
      },
    },
    {
      key: 'names',
      value: TEST_NAMES_DATA,
    },
    { key: 'states', value: TEST_STATES_DATA },
    { key: 'rivalries', value: { rivalries: [] } },
    { key: 'betting_odds', value: TEST_BETTING_ODDS_DATA },
  ];

  for (const record of baseRecords) {
    await tx.objectStore('baseData').put(record);
  }
  await tx.done;
  const artifacts = buildCompletedSeasonArtifacts(
    league,
    [championship],
    await db.getAllFromIndex('gameDetails', 'year', league.info.currentYear),
    await db.getAll('players'),
  );
  await db.put('seasonMemories', artifacts.memory);
  for (const season of artifacts.playerSeasons) {
    await db.put('playerSeasons', season);
  }
};

const loadPersistedLeague = async () => {
  const db = await getDb();
  const record = await db.get('league', 'current');
  return record?.value as LeagueState;
};

describe('offseason lifecycle integration', () => {
  beforeEach(resetDatabase);

  it.each([
    'realignment',
    'progression',
    'recruiting',
    'recruiting_summary',
    'roster_cuts',
    'set_starters',
  ] satisfies OffseasonFlowTarget[])(
    'advances directly from summary to %s and stops there',
    async target => {
      await seedFullCycle();

      const result = await advanceOffseasonToStage(target);
      const league = await loadPersistedLeague();

      expect(result).toMatchObject({
        previousStage: 'summary',
        currentStage: target,
      });
      expect(league.info.stage).toBe(target);
      if (target === 'set_starters') {
        expect(league.info.currentYear).toBe(2026);
        expect(league.scheduleBuilt).toBe(false);
        expect(league.simInitialized).toBe(false);
      }
    },
  );

  it('resumes from the last committed stage after a later transition fails', async () => {
    await seedFullCycle();
    const db = await getDb();
    const odds = await db.get('baseData', 'betting_odds');
    if (!odds) throw new Error('Expected seeded betting-odds data.');
    await db.delete('baseData', 'betting_odds');

    await expect(
      advanceOffseasonToStage('set_starters'),
    ).rejects.toThrow('Season reset data is unavailable');
    expect((await loadPersistedLeague()).info.stage).toBe(
      'roster_cuts',
    );

    await db.put('baseData', odds);
    await expect(
      advanceOffseasonToStage('set_starters'),
    ).resolves.toMatchObject({ currentStage: 'set_starters' });
    expect((await loadPersistedLeague()).info.stage).toBe('set_starters');
  });

  it('honors visible current-round allocations before AI completes recruiting', async () => {
    await seedFullCycle();
    await advanceOffseasonToStage('recruiting');
    const state = (await loadRecruitingState())!;
    const prospectId = state.prospects[0].id;
    await updateRecruitingBoard({
      expectedStage: 'recruiting',
      expectedYear: state.year,
      expectedRound: state.round,
      expectedVersion: state.version,
      prospectIds: [prospectId],
    });

    await advanceOffseasonToStage('recruiting_summary', {
      recruitingAllocations: { [prospectId]: 5 },
    });

    const finalized = (await loadRecruitingState())!;
    const userInterest = finalized.prospects
      .find(prospect => prospect.id === prospectId)!
      .interest.find(interest => interest.teamId === 1)!;
    expect(userInterest.lifetimePoints).toBeGreaterThanOrEqual(5);
    expect((await loadPersistedLeague()).info.stage).toBe(
      'recruiting_summary',
    );
  });

  it('serializes concurrent flow requests without repeating a transition', async () => {
    await seedFullCycle();

    const results = await Promise.allSettled([
      advanceOffseasonToStage('progression'),
      advanceOffseasonToStage('progression'),
    ]);

    expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter(result => result.status === 'rejected')).toHaveLength(1);
    expect((await loadPersistedLeague()).info.stage).toBe('progression');
  });

  it('keeps team and player box scores for an ordinary AI game in the next preseason', async () => {
    await seedFullCycle();
    const db = await getDb();
    const source = await loadPersistedLeague();
    const observer = buildTestTeam({
      id: 3,
      name: 'Observer State',
      abbreviation: 'OBS',
      ranking: 3,
      conference: 'Independent',
      confName: 'Independent',
    });
    const teams = [...source.teams, observer];
    const league = buildTestLeague('summary', {
      ...source,
      info: { ...source.info, team: observer.name },
      teams,
      conferences: [{ ...source.conferences[0], teams }],
      resumeSnapshot: undefined,
      idCounters: { game: 3, player: 5 },
    });
    const championship = (await db.get('games', 1))!;
    const championshipDetail = (await db.get('gameDetails', championship.id))!;
    const regularGame: GameRecord = {
      ...championship,
      id: 2,
      baseLabel: 'Test State vs Opponent State',
      name: null,
      gameType: 'regular_season',
      weekPlayed: 1,
    };
    await db.put('league', { key: 'current', value: league });
    const originalPlayer = (await db.get('players', 1))!;
    await db.put('players', { ...originalPlayer, year: 'sr' });
    await db.put('players', buildTestPlayer({ id: 3, teamId: observer.id }));
    await db.put('players', buildTestPlayer({ id: 4, teamId: originalPlayer.teamId }));
    await db.put('games', regularGame);
    const regularDetail = {
      ...championshipDetail,
      gameId: regularGame.id,
      teamStats: {
        ...championshipDetail.teamStats,
        teamA: { ...championshipDetail.teamStats.teamA, rushYards: 10 },
      },
      playerStats: championshipDetail.playerStats.map(stats => ({ ...stats, rush_yards: 10 })),
      drives: championshipDetail.drives.map(drive => ({
        ...drive,
        startingFP: 90,
        plays: drive.plays.map(play => ({ ...play, startingFP: 90, yardsLeft: 10, yardsGained: 10 })),
      })),
    };
    await db.put('gameDetails', regularDetail);
    await db.put('baseData', {
      key: 'historical-games:index',
      value: { source: 'CollegeFootballData.com', years: [2025] },
    });

    const players = await db.getAll('players');
    for (const player of players) {
      await db.put('playerOrigins', {
        playerId: player.id,
        kind: 'initial_roster',
        acquisitionYear: league.info.startYear,
        originalTeamId: player.teamId,
        classAtStart: player.year,
      });
    }
    const games = [championship, regularGame];
    for (const game of games) {
      await db.put('newsItems', {
        id: `game:${game.id}`,
        type: 'game',
        gameId: game.id,
        year: game.year,
        week: game.weekPlayed,
        teamIds: [game.teamAId, game.teamBId],
        featuredPlayerId: null,
        headline: game.baseLabel,
        deck: 'Test State won 6–0.',
        importance: 1,
        primaryAngle: 'routine_result',
        storylines: ['routine_result'],
      });
    }
    const { memory, playerSeasons } = buildCompletedSeasonArtifacts(
      league,
      games,
      await db.getAll('gameDetails'),
      players,
    );
    await db.put('seasonMemories', memory);
    for (const season of playerSeasons) await db.put('playerSeasons', season);

    await initializeDatabase();
    const gameBefore = await loadGame(regularGame.id);
    if (gameBefore.kind !== 'result') throw new Error('Expected a completed game.');
    expect(gameBefore.drives).toHaveLength(1);
    expect(gameBefore.resultSummary.teamA.totalYards).toBe(10);
    expect(gameBefore.resultSummary.boxScore.teamA.rushing).toEqual([
      expect.objectContaining({ playerId: 1, statLine: '1 ATT • 10 yds • 1 TD' }),
    ]);
    const playerBefore = await loadPlayer('1');
    expect(playerBefore.game_logs[2025]).toHaveLength(2);
    expect(playerBefore.career_stats[2025].games).toBe(2);

    await advanceOffseasonToStage('set_starters');
    await initializeDatabase();

    expect((await loadPersistedLeague()).info).toMatchObject({ currentYear: 2026, stage: 'set_starters' });
    expect(await db.get('gameDetails', championship.id)).toEqual(championshipDetail);
    expect(await db.get('gameDetails', regularGame.id)).toEqual({ ...regularDetail, drives: [] });
    expect(await db.get('games', regularGame.id)).toEqual(regularGame);
    expect(await db.get('seasonMemories', 2025)).toEqual(memory);
    expect(await db.get('players', 1)).toBeUndefined();
    expect(await db.get('historicalPlayers', 1)).toBeDefined();
    expect(await loadGame(regularGame.id)).toMatchObject({
      kind: 'result',
      drives: [],
      resultSummary: gameBefore.resultSummary,
    });
    const playerAfter = await loadPlayer('1');
    expect(playerAfter.game_logs[2025].map(log => [log.game.id, log.stats]))
      .toEqual(playerBefore.game_logs[2025].map(log => [log.game.id, log.stats]));
    expect(playerAfter.career_stats).toEqual(playerBefore.career_stats);
  });

  it('advances a complete offseason with each mutation applied once', async () => {
    await seedFullCycle();

    const summaryPreview = await loadSeasonSummary();
    const summaryReload = await loadSeasonSummary();
    expect(summaryReload).toEqual(summaryPreview);
    await advanceOffseasonStage('summary');
    let league = await loadPersistedLeague();
    const memoryDb = await getDb();
    expect(await memoryDb.get('seasonMemories', 2025)).toMatchObject({
      year: 2025,
      postseason: {
        playoff: { configuration: { teams: 2 }, seeds: [1, 2], games: { natty: 1 } },
      },
    });
    expect(league.info.stage).toBe('realignment');
    expect(league.teams[0]).toMatchObject({
      prestige: 7,
    });
    const savedHistory = await memoryDb.get('baseData', 'history');
    const archivedRow = (savedHistory?.value as {
      teams: Record<string, Array<[number, number, number, number, number, number]>>;
    }).teams['Test State'].find(([year]) => year === 2025);
    if (!archivedRow) throw new Error('Expected the archived 2025 history row.');
    const [, , , , , archivedPrestige] = archivedRow;
    expect(archivedPrestige).toBe(4);
    await expect(advanceOffseasonStage('summary')).rejects.toMatchObject({
      actualStage: 'realignment',
    });
    expect(await memoryDb.count('seasonMemories')).toBe(1);

    const setupPreview = await loadRealignment();
    await expect(loadRealignment()).resolves.toEqual(setupPreview);
    await advanceOffseasonStage('realignment');
    league = await loadPersistedLeague();
    expect(league.info).toMatchObject({
      stage: 'progression',
      currentYear: 2026,
    });
    expect(league.seasonSettings.playoff.teams).toBe(4);
    expect(league.teams.map(team => team.name)).toContain('Entry State');
    const entryTeam = league.teams.find(team => team.name === 'Entry State')!;
    const entryPlayers = (await memoryDb.getAll('players')).filter(
      player => player.teamId === entryTeam.id,
    );
    expect(entryPlayers).toHaveLength(FINAL_ROSTER_SIZE);
    expect(new Set(entryPlayers.map(player => player.year))).toEqual(
      new Set(['fr', 'so', 'jr', 'sr']),
    );
    expect(
      (await memoryDb.getAll('playerOrigins')).filter(
        origin => origin.kind === 'program_entry',
      ),
    ).toHaveLength(FINAL_ROSTER_SIZE);
    await expect(
      advanceOffseasonStage('realignment'),
    ).rejects.toMatchObject({
      actualStage: 'progression',
    });

    const progressionPreview = await loadRosterProgression();
    await expect(loadRosterProgression()).resolves.toEqual(
      progressionPreview,
    );
    await advanceOffseasonStage('progression');
    league = await loadPersistedLeague();
    const db = await getDb();
    expect(league.info.stage).toBe('recruiting');
    expect((await loadRecruitingState())?.version).toBe(1);
    expect((await db.get('players', 1))).toMatchObject({
      year: 'sr',
      rating: 85,
    });
    expect(
      (await db.getAllFromIndex('players', 'teamId', entryTeam.id)).map(player => player.id),
    ).toEqual(entryPlayers.filter(player =>
      player.year !== 'sr' || (!player.starter && player.redshirtSeason === null),
    ).map(player => player.id));
    await expect(
      advanceOffseasonStage('progression'),
    ).rejects.toMatchObject({
      actualStage: 'recruiting',
    });

    for (let round = 1; round <= 6; round += 1) {
      const state = await loadRecruitingState();
      await advanceRecruitingRound({
        expectedStage: 'recruiting',
        expectedYear: 2026,
        expectedRound: round as 1 | 2 | 3 | 4 | 5 | 6,
        expectedVersion: state!.version,
        allocations: {},
      });
    }
    const ready = await loadRecruitingState();
    await finalizeRecruiting({
      expectedStage: 'recruiting',
      expectedYear: 2026,
      expectedRound: 6,
      expectedVersion: ready!.version,
    });
    const recruitedPlayers = await db.getAll('players');
    expect((await loadPersistedLeague()).info.stage).toBe(
      'recruiting_summary',
    );
    const finalizedRecruiting = (await loadRecruitingState())!;
    const recruitingSummary = await loadRecruitingSummary();
    const persistedFreshmen = recruitedPlayers
      .filter(player => player.year === 'fr' && player.redshirtSeason === null)
      .length;
    const committedProspects = finalizedRecruiting.prospects
      .filter(prospect => prospect.committedTeamId !== null)
      .sort(
        (left, right) =>
          left.nationalRank - right.nationalRank || left.id - right.id,
      );
    expect(recruitingSummary.playerRankings).toHaveLength(
      persistedFreshmen,
    );
    expect(
      recruitingSummary.playerRankings.map(player => ({
        id: player.prospectId,
        rank: player.rank,
      })),
    ).toEqual(
      committedProspects.map(prospect => ({
        id: prospect.id,
        rank: prospect.nationalRank,
      })),
    );
    await expect(loadRecruitingSummary()).resolves.toEqual(
      recruitingSummary,
    );

    await advanceOffseasonStage('recruiting_summary');
    expect((await loadPersistedLeague()).info.stage).toBe('roster_cuts');
    expect(await loadRecruitingState()).not.toBeNull();
    const rosterCutPlayers = await db.getAll('players');
    recruitedPlayers.forEach(player => {
      expect(rosterCutPlayers).toContainEqual(player);
    });
    await expect(
      advanceOffseasonStage('recruiting_summary'),
    ).rejects.toMatchObject({
      actualStage: 'roster_cuts',
    });

    const cutsPreview = await loadRosterCuts();
    await expect(loadRosterCuts()).resolves.toEqual(cutsPreview);
    const activePlayers = rosterCutPlayers.filter(
      player => player.teamId === cutsPreview.team.id,
    ).length;
    expect(cutsPreview.summary).toMatchObject({
      activePlayers,
      requiredCuts: activePlayers - FINAL_ROSTER_SIZE,
    });
    const finalizationGuard = {
      expectedStage: 'roster_cuts' as const,
      expectedYear: 2026,
      expectedRound: 6 as const,
      expectedStatus: 'finalized' as const,
      expectedVersion: cutsPreview.cursor!.version,
    };
    await finalizeRoster(finalizationGuard);
    league = await loadPersistedLeague();
    const preseasonPlayers = await db.getAll('players');
    cutsPreview.recommendedCutIds.forEach(projectedId => {
      expect(
        preseasonPlayers.find(player => player.id === projectedId),
      ).toBeUndefined();
    });
    league.teams.forEach(team => {
      POSITION_ORDER.forEach(position => {
        const active = preseasonPlayers.filter(
          player =>
            player.teamId === team.id &&
            player.pos === position,
        );
        expect(active.length).toBeGreaterThanOrEqual(
          ROSTER[position].starters,
        );
        expect(active.filter(player => player.starter)).toHaveLength(
          ROSTER[position].starters,
        );
      });
      expect(
        preseasonPlayers.filter(
          player => player.teamId === team.id,
        ),
      ).toHaveLength(FINAL_ROSTER_SIZE);
    });
    expect(league.info.stage).toBe('set_starters');
    expect(await loadRecruitingState()).toBeNull();
    expect(league.scheduleBuilt).toBe(false);
    expect(league.simInitialized).toBe(false);
    await expect(
      finalizeRoster(finalizationGuard),
    ).rejects.toBeDefined();
    await expect(loadCurrentStageRoute()).resolves.toBe('/preseason/lineup');
    await changePreseasonStep('set_starters', 2026);
    await expect(loadCurrentStageRoute()).resolves.toBe('/noncon');
    const scheduling = await loadNonCon();
    expect(scheduling.info).toMatchObject({ stage: 'non_conference', currentYear: 2026 });
    await expect(loadNonCon()).resolves.toEqual(scheduling);
    await expect(initializeSeason(2026)).resolves.toMatchObject({
      stage: 'season', year: 2026, route: '/dashboard',
    });
  });

  it('keeps completed-season rules active until it applies the next-season draft', async () => {
    await seedFullCycle();
    await advanceOffseasonStage('summary');
    const completed = await loadPersistedLeague();
    const draftPlayoff = {
      teams: 12,
      selection: { type: 'at-large' },
      seeding: { type: 'straight' },
    } as const;

    await updateNextSeasonConfiguration({
      conferencePolicy: 'current',
      postseasonPolicy: 'custom',
      playoff: draftPlayoff,
    });
    const editing = await loadPersistedLeague();
    expect(editing.seasonSettings).toEqual(completed.seasonSettings);
    expect(editing.playoff).toEqual(completed.playoff);
    expect(editing.resumeSnapshot).toEqual(completed.resumeSnapshot);
    expect(editing.info.lastWeek).toBe(16);
    await expect(loadRealignment()).resolves.toMatchObject({
      playoffTeams: 2,
      previousPlayoffTeams: 2,
      configuration: { conferencePolicy: 'current', playoff: draftPlayoff },
    });
    await expect(loadPlayoffBracket()).resolves.toMatchObject({ format: 2, isProjection: false });

    await advanceOffseasonStage('realignment');

    const advanced = await loadPersistedLeague();
    expect(advanced.info).toMatchObject({ currentYear: 2026, stage: 'progression', lastWeek: 19 });
    expect(advanced.seasonSettings).toEqual({ conferencePolicy: 'current', playoff: draftPlayoff });
    expect(advanced.playoff).toEqual({ seeds: [] });
    expect(advanced.resumeSnapshot).toBeNull();
    const db = await getDb();
    expect((await db.get('seasonMemories', 2025))?.postseason.playoff.configuration)
      .toEqual(completed.seasonSettings.playoff);
  });

  it('never combines a stale configuration with realignment advancement', async () => {
    await seedFullCycle();
    await advanceOffseasonStage('summary');

    const results = await Promise.allSettled([
      advanceOffseasonStage('realignment'),
      updateNextSeasonConfiguration({ conferencePolicy: 'current' }),
    ]);

    expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1);
    const league = await loadPersistedLeague();
    if (league.info.stage === 'progression') {
      expect(league.info.currentYear).toBe(2026);
      expect(league.seasonSettings.conferencePolicy).toBe('historical');
    } else {
      expect(league.info).toMatchObject({
        stage: 'realignment',
        currentYear: 2025,
      });
      expect(league.nextSeason.conferencePolicy).toBe('current');
      expect(league.seasonSettings.conferencePolicy).toBe('historical');
    }
  });

  it('applies the exact user-team progression preview once', async () => {
    await seedFullCycle();
    await advanceOffseasonStage('summary');
    await advanceOffseasonStage('realignment');

    const db = await getDb();
    const leagueRecord = await db.get('league', 'current');
    const progressionLeague = leagueRecord?.value as LeagueState;
    progressionLeague.idCounters!.player = 200;
    await db.put('league', {
      key: 'current',
      value: progressionLeague,
    });
    const existingPlayers = await db.getAll('players');
    const playerIdsToReplace = existingPlayers
      .filter(player => player.teamId === progressionLeague.teams[0].id)
      .map(player => player.id);
    const replacementTx = db.transaction('players', 'readwrite');
    for (const playerId of playerIdsToReplace) {
      await replacementTx.objectStore('players').delete(playerId);
    }
    await replacementTx.done;
    const previewPlayers = [
      buildTestPlayer({
        id: 100,
        year: 'fr',
        rating: 70,
        rating_so: 74,
      }),
      buildTestPlayer({
        id: 101,
        year: 'so',
        rating: 75,
        rating_jr: 81,
      }),
      buildTestPlayer({
        id: 102,
        year: 'jr',
        rating: 80,
        rating_sr: 87,
      }),
      buildTestPlayer({
        id: 103,
        year: 'sr',
        rating: 90,
        starter: true,
      }),
    ];
    const playerTx = db.transaction('players', 'readwrite');
    for (const player of previewPlayers) {
      await playerTx.objectStore('players').put(player);
    }
    await playerTx.done;

    const preview = await loadRosterProgression();
    expect(preview.returning).toHaveLength(3);
    expect(preview.departing.map(player => player.id)).toEqual([103]);

    await advanceOffseasonStage('progression');
    const persistedPlayers = await db.getAll('players');
    preview.returning.forEach(projected => {
      expect(
        persistedPlayers.find(player => player.id === projected.id),
      ).toMatchObject({
        year: projected.projectedClass,
        rating: projected.projectedRating,
      });
    });
    expect(persistedPlayers.some(player => player.id === 103)).toBe(false);

    await expect(
      advanceOffseasonStage('progression'),
    ).rejects.toMatchObject({
      actualStage: 'recruiting',
    });
  });

});
