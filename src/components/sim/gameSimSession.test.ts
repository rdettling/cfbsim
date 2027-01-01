import { afterEach, describe, expect, it, vi } from 'vitest';
import { TRY_FIELD_POSITION } from '../../domain/sim/conversions';
import { SIM_TUNING, withSimTuning } from '../../domain/sim/config';
import { buildDriveResponse, hydrateGame, simGame } from '../../domain/sim/engine';
import { buildStartersCacheFromPlayers } from '../../domain/sim/statistics';
import { buildWinProbabilityTimeline } from '../../domain/sim/winProbabilityTimeline';
import {
  createSeededRandom,
  withSeededMathRandom,
} from '../../domain/utils/random';
import {
  buildTestLeague,
  buildTestPlayer,
  buildTestTeam,
} from '../../test/fixtures';
import type { GameRecord, PlayerRecord } from '../../types/db';
import { resolveGameSimDecisionPrompt } from './gameSimDecision';
import {
  advanceGameSimSession,
  createGameSimSession,
  type GameSimSession,
} from './gameSimSession';
import { currentWinProbabilitySnap } from './liveWinProbability';

const buildFixture = () => {
  const teamA = buildTestTeam({
    id: 1,
    name: 'Alpha',
    abbreviation: 'ALP',
  });
  const teamB = buildTestTeam({
    id: 2,
    name: 'Beta',
    abbreviation: 'BET',
    ranking: 2,
  });
  const league = buildTestLeague('season', {
    info: {
      ...buildTestLeague('season').info,
      team: teamA.name,
    },
    teams: [teamA, teamB],
  });
  const record: GameRecord = {
    id: 91,
    teamAId: teamA.id,
    teamBId: teamB.id,
    homeTeamId: null,
    awayTeamId: null,
    neutralSite: true,
    venue: null,
    winnerId: teamB.id,
    baseLabel: 'Alpha vs Beta',
    name: null,
    gameType: 'regular_season',
    rivalryKey: null,
    spreadA: '',
    spreadB: '',
    moneylineA: '',
    moneylineB: '',
    winProbA: 0.5,
    winProbB: 0.5,
    weekPlayed: 1,
    year: 2026,
    rankATOG: 1,
    rankBTOG: 2,
    resultA: 'L',
    resultB: 'W',
    overtime: 2,
    quarter: 4,
    clockSecondsLeft: 0,
    scoreA: 10,
    scoreB: 17,
    watchability: 50,
  };
  let playerId = 1;
  const positions = ['qb', 'rb', 'wr', 'te', 'k', 'p', 'dl', 'lb', 'cb', 's'];
  const players: PlayerRecord[] = [teamA, teamB].flatMap(team =>
    positions.map(pos =>
      buildTestPlayer({
        id: playerId++,
        teamId: team.id,
        first: team.abbreviation,
        last: pos.toUpperCase(),
        pos,
        starter: true,
      }),
    ),
  );
  const teamsById = new Map([
    [teamA.id, teamA],
    [teamB.id, teamB],
  ]);
  return {
    league,
    record,
    teamsById,
    starters: buildStartersCacheFromPlayers(players),
    playersById: new Map(players.map(player => [player.id, player])),
    simGame: hydrateGame(record, teamsById),
    preRecordA: '0-0',
    preRecordB: '0-0',
    isUserGame: true,
  };
};

const advance = (
  session: GameSimSession,
  scope: 'play' | 'drive',
  decision: Parameters<typeof advanceGameSimSession>[1]['decision'] = 'auto',
) =>
  advanceGameSimSession(session, {
    scope,
    decision,
    selectedTempo: 'auto',
    timeoutAfterPlay: false,
  });

const prepareFourthDown = (session: GameSimSession, fieldPosition: number, yardsLeft = 1) => {
  const state = session.simulation.driveState;
  state.fieldPosition = fieldPosition;
  state.down = 4;
  state.yardsLeft = yardsLeft;
};

const enterOvertime = (session: GameSimSession) => {
  advance(session, 'play');
  const { game } = session.simulation.possession;
  game.quarter = 4;
  game.clockSecondsLeft = 1;
  prepareFourthDown(session, 10);
  advance(session, 'play', { kind: 'special_teams', concept: 'punt' });
};

const probabilityTimeline = (session: GameSimSession) => {
  const { context, simulation } = session;
  const { game } = simulation.possession;
  return buildWinProbabilityTimeline(
    { teamAId: game.teamA.id, scoreA: game.scoreA, scoreB: game.scoreB },
    buildDriveResponse([...session.driveRecords], session.playRecords, context.teamsById),
    context.record.winProbA,
    currentWinProbabilitySnap(simulation),
    game.winner !== null,
  );
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('interactive game simulation session', () => {
  it('initializes a clean game and the opening possession', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const session = createGameSimSession(buildFixture());

    expect(session.simulation.possession.game.winner).toBeNull();
    expect(session.driveRecords).toEqual([]);
    expect(session.playRecords).toEqual([]);
    expect(session.simulation.possession.game).toMatchObject({
      scoreA: 0,
      scoreB: 0,
      overtime: 0,
      quarter: 1,
      clockSecondsLeft: 900,
      clockRunning: false,
      timeoutsRemainingA: 3,
      timeoutsRemainingB: 3,
      winner: null,
      resultA: null,
      resultB: null,
    });
    expect(session.simulation.openingIsTeamA).toBe(true);
    expect(session.simulation.possession.offense.id).toBe(1);
    expect(session.simulation.possession.defense.id).toBe(2);
    expect(session.simulation.driveState.drive).toMatchObject({
      driveNum: 0,
      offenseId: 1,
      defenseId: 2,
    });
  });

  it('publishes one play without duplicating its buffered artifacts', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const session = createGameSimSession(buildFixture());
    const result = advance(session, 'play');

    expect(result.plays).toHaveLength(1);
    expect(result.plays[0].call).toEqual({ kind: 'kickoff', attempt: 'deep' });
    expect(session.simulation.driveState.phase).toBe('scrimmage');
    expect(session.playRecords).toEqual(result.plays);
    expect(session.playRecords[0].driveId).toBe(result.drive.id);
    expect(session.playRecords[0].id).toBe(result.drive.id * 1000 + 1);
    expect(session.driveRecords).toHaveLength(result.driveComplete ? 1 : 0);
  });

  it.each([false, true])('gives the ball to the team that recovers an onside kick (kicker recovers: %s)', kickingTeamRecovers => {
    const tuning = structuredClone(SIM_TUNING);
    Object.assign(tuning.kickoffs.onside, {
      recoveryProbability: Number(kickingTeamRecovers),
      minimumDistance: 10,
      maximumDistance: 10,
    });
    withSimTuning(tuning, () => {
      const fixture = buildFixture();
      fixture.league.info.team = fixture.simGame.teamB.name;
      const session = createGameSimSession(fixture);
      expect(resolveGameSimDecisionPrompt({ ...session.simulation, userTeamId: 1 })).toBeNull();
      expect(resolveGameSimDecisionPrompt({ ...session.simulation, userTeamId: 2 }))
        .toEqual({ type: 'kickoff' });

      const result = advance(session, 'play', { kind: 'kickoff', attempt: 'onside' });
      const play = result.plays[0];
      expect(play).toMatchObject({
        call: { kind: 'kickoff', attempt: 'onside' },
        result: kickingTeamRecovers
          ? 'onside kick recovered by kicking team'
          : 'onside kick recovered by receiving team',
        return: null,
        startingFP: 55,
        scoreA: 0,
        scoreB: 0,
      });
      expect(result.driveComplete).toBe(kickingTeamRecovers);
      expect(session.simulation.possession.game.clockSecondsLeft).toBeGreaterThanOrEqual(897);
      expect(session.simulation.possession.game.clockSecondsLeft).toBeLessThanOrEqual(899);
      expect(session.simulation.possession.offense.id).toBe(kickingTeamRecovers ? 2 : 1);
      expect(session.simulation.driveState).toMatchObject({
        phase: 'scrimmage',
        fieldPosition: kickingTeamRecovers ? 45 : 55,
        down: 1,
        yardsLeft: 10,
      });
      expect(currentWinProbabilitySnap(session.simulation)).toMatchObject({
        possession: kickingTeamRecovers ? 'B' : 'A',
        fieldPosition: kickingTeamRecovers ? 45 : 55,
      });

    });
  });

  it.each([
    { quarter: 3, secondsLeft: 61, scoreA: 21, scoreB: 14, timeouts: 0, attempt: 'deep' },
    { quarter: 4, secondsLeft: 90, scoreA: 21, scoreB: 14, timeouts: 0, attempt: 'onside' },
    { quarter: 4, secondsLeft: 90, scoreA: 21, scoreB: 14, timeouts: 3, attempt: 'deep' },
    { quarter: 4, secondsLeft: 150, scoreA: 21, scoreB: 7, timeouts: 3, attempt: 'deep' },
    { quarter: 4, secondsLeft: 90, scoreA: 21, scoreB: 7, timeouts: 3, attempt: 'onside' },
    { quarter: 4, secondsLeft: 61, scoreA: 14, scoreB: 21, timeouts: 0, attempt: 'deep' },
  ])('automatically kicks $attempt in Q$quarter at $secondsLeft seconds, $scoreA–$scoreB with $timeouts timeouts',
    ({ quarter, secondsLeft, scoreA, scoreB, timeouts, attempt }) => {
      const session = createGameSimSession(buildFixture());
      Object.assign(session.simulation.possession.game, {
        quarter, clockSecondsLeft: secondsLeft, scoreA, scoreB, timeoutsRemainingB: timeouts,
      });
      expect(advance(session, 'play').plays[0].call).toEqual({ kind: 'kickoff', attempt });
    },
  );

  it('spots an onside kick after a safety from the kicking team’s 20', () => {
    const tuning = structuredClone(SIM_TUNING);
    tuning.kickoffs.touchbackRate = 1;
    Object.assign(tuning.kickoffs.onside, { recoveryProbability: 1, minimumDistance: 10, maximumDistance: 10 });
    withSimTuning(tuning, () => {
      const session = createGameSimSession(buildFixture());
      advance(session, 'play');
      session.simulation.driveState.fieldPosition = 1;

      const safety = advance(session, 'play', { kind: 'clock_management', action: 'kneel' });
      expect(safety.drive.result).toBe('safety');
      expect(safety.scoringPlay).toMatchObject({ teamName: 'Beta', label: 'Safety', points: 2, endZone: 'left' });
      expect(session.simulation.driveState.phase).toBe('kickoff');
      advance(session, 'play', { kind: 'kickoff', attempt: 'onside' });

      expect(session.simulation.possession.offense.id).toBe(1);
      expect(session.simulation.driveState.fieldPosition).toBe(30);
    });
  });

  it('scores a kickoff return and kicks back to the other team after the try', () => {
    const tuning = structuredClone(SIM_TUNING);
    Object.assign(tuning.kickoffs, { touchbackRate: 0, catchMin: 1, catchMax: 1, returnMin: 99, returnMax: 99 });
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    withSimTuning(tuning, () => {
      const session = createGameSimSession(buildFixture());
      const kickoff = advance(session, 'play');
      expect(kickoff.plays[0]).toMatchObject({
        playType: 'kickoff',
        result: 'touchdown',
        return: { startFP: 1, yards: 99 },
        yardsGained: 0,
      });
      expect(session.simulation.possession.game.scoreA).toBe(6);
      expect(kickoff.scoringPlay).toEqual({
        id: kickoff.plays[0].id,
        teamName: 'Alpha',
        label: 'Touchdown',
        points: 6,
        endZone: 'right',
      });
      expect(session.simulation.driveState.phase).toBe('try');
      const attempt = advance(session, 'play', { kind: 'try', attempt: 'extra_point' });
      expect(attempt.drive).toMatchObject({ offenseId: 1, result: 'touchdown', points: 7 });
      expect(attempt.scoringPlay).toMatchObject({ teamName: 'Alpha', label: 'Extra point', points: 1, endZone: 'right' });
      expect(session.simulation.driveState.phase).toBe('kickoff');
      expect(session.simulation.possession.offense.id).toBe(2);
    });
  });

  it.each(['interception', 'punt'] as const)(
    'credits a %s return touchdown and its try to the receiving team',
    source => {
      const random = vi.spyOn(Math, 'random').mockReturnValue(0.5);
      const tuning = structuredClone(SIM_TUNING);
      tuning.kickoffs.touchbackRate = 1;
      Object.assign(tuning.outcomes.punt, { returnProbability: 1, returnMean: 100, returnStdDev: 0 });
      Object.assign(tuning.outcomes.interception, { returnProbability: 1, returnMean: 30, returnStdDev: 0 });
      tuning.outcomes.interception.depth.screen = { mean: 0, stdDev: 0 };

      withSimTuning(tuning, () => {
        const session = createGameSimSession(buildFixture());
        advance(session, 'play');
        if (source === 'punt') prepareFourthDown(session, 25, 10);
        else {
          session.simulation.driveState.fieldPosition = 5;
          random.mockReturnValueOnce(0.99).mockReturnValueOnce(0.99).mockReturnValueOnce(0);
        }
        const returned = advance(session, 'play', source === 'punt'
          ? { kind: 'special_teams', concept: 'punt' }
          : { kind: 'offense', concept: 'screen' });
        const play = returned.plays[0];
        expect(play.result).toBe(source);
        expect(play.yardsGained).toBe(0);
        expect((play.return?.startFP ?? 0) + (play.return?.yards ?? 0)).toBe(100);
        expect(session.simulation.possession.game.scoreB).toBe(6);
        expect(returned.scoringPlay).toMatchObject({ teamName: 'Beta', label: 'Touchdown', points: 6, endZone: 'left' });
        expect(session.simulation.possession.offense.id).toBe(2);

        const attempt = advance(session, 'play', { kind: 'try', attempt: 'extra_point' });
        expect(attempt.plays[0]).toMatchObject({ offenseId: 2, result: 'made extra point' });
        expect(attempt.drive).toMatchObject({
          offenseId: 1, points: 0, result: 'defensive return touchdown', scoreBAfter: 7,
        });
        expect(session.simulation.driveState.phase).toBe('kickoff');
        expect(session.simulation.possession.offense.id).toBe(1);
      });
    },
  );

  it('publishes no scoring animation when simulating a whole scoring drive', () => {
    const tuning = structuredClone(SIM_TUNING);
    Object.assign(tuning.kickoffs, { touchbackRate: 0, catchMin: 1, catchMax: 1, returnMin: 99, returnMax: 99 });
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    withSimTuning(tuning, () => {
      const session = createGameSimSession(buildFixture());
      const drive = advance(session, 'drive');
      expect(drive.drive.points).toBe(7);
      expect(drive.scoringPlay).toBeNull();
    });
  });

  it('matches auto-drive advancement with repeated play advancement', () => {
    const runDrive = (scope: 'play' | 'drive') =>
      withSeededMathRandom(createSeededRandom(2468), () => {
        const session = createGameSimSession(buildFixture());
        if (scope === 'drive') {
          advance(session, 'drive');
        } else {
          while (session.driveRecords.length === 0) {
            advance(session, 'play');
          }
        }
        return {
          drives: structuredClone(session.driveRecords),
          plays: structuredClone(session.playRecords),
          probability: probabilityTimeline(session),
        };
      });

    const batched = runDrive('drive');
    const stepped = runDrive('play');
    expect(stepped).toEqual(batched);
    expect(batched.drives).toHaveLength(1);
    expect(batched.probability).toHaveLength(batched.plays.length + 1);
    expect(batched.probability[0].probabilityA).toBe(0.5);
    expect(batched.probability.map(point => point.play?.text ?? null)).toEqual([
      null, ...batched.plays.map(play => play.text),
    ]);
    expect(batched.probability.map(point => point.play?.header ?? null)).toEqual([
      null, ...batched.plays.map(play => play.header),
    ]);
    expect(batched.plays.map(play => play.id)).toEqual(
      [...batched.plays]
        .sort((left, right) => left.id - right.id)
        .map(play => play.id),
    );
    expect(new Set(batched.plays.map(play => play.id)).size).toBe(
      batched.plays.length,
    );
  });

  it('keeps a full seeded batch and spectator game identical', () => {
    const seed = 77;
    const batch = buildFixture();
    const drives = withSeededMathRandom(createSeededRandom(seed), () =>
      simGame(batch.simGame, batch.starters),
    );

    const live = withSeededMathRandom(createSeededRandom(seed), () => {
      const session = createGameSimSession({ ...buildFixture(), isUserGame: false });
      while (!session.simulation.possession.game.winner) {
        advance(session, session.driveRecords.length % 2 === 0 ? 'play' : 'drive');
      }
      return session;
    });

    expect(live.simulation.possession.game).toEqual(batch.simGame);
    expect(live.driveRecords).toEqual(drives.map(({ record }) => record));
    expect(live.playRecords).toEqual(drives.flatMap(({ plays }) => plays));
  });

  it('previews the same fourth-down choice that the snap resolves', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const calls = new Set<string>();
    for (let playCount = 0; playCount < 12; playCount += 1) {
      const fixture = buildFixture();
      fixture.league.info.team = fixture.simGame.teamB.name;
      const session = createGameSimSession(fixture);
      advance(session, 'play');
      const { driveState, possession } = session.simulation;
      prepareFourthDown(session, 84, 3);
      driveState.playCount = playCount;
      const prompt = resolveGameSimDecisionPrompt({
        driveState,
        possession,
        userTeamId: session.context.userTeamId,
      });
      const result = advance(session, 'play', prompt ? { kind: 'defense', intent: 'base' } : 'auto');
      const kind = result.plays[0].call.kind;
      expect(kind).toBe(prompt ? 'scrimmage' : 'special_teams');
      calls.add(kind);
    }
    expect(calls).toEqual(new Set(['scrimmage', 'special_teams']));
  });

  it('opens the second half with a kickoff to the other team after a punt at the horn', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const session = createGameSimSession(buildFixture());
    advance(session, 'play');
    session.simulation.possession.game.quarter = 2;
    session.simulation.possession.game.clockSecondsLeft = 1;

    prepareFourthDown(session, 10);

    const result = advance(session, 'play', { kind: 'special_teams', concept: 'punt' });

    expect(result.driveComplete).toBe(true);
    expect(result.drive.result).toBe('punt');
    expect(session.simulation.possession.game.quarter).toBe(3);
    expect(session.simulation.driveState.phase).toBe('kickoff');
    expect(session.simulation.possession.offense.id).toBe(2);
    expect(advance(session, 'play').plays[0].call.kind).toBe('kickoff');
  });

  it('finalizes one terminal regulation session without duplicate records', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const session = createGameSimSession(buildFixture());
    advance(session, 'play');
    session.simulation.possession.game.quarter = 4;
    session.simulation.possession.game.clockSecondsLeft = 1;
    session.simulation.possession.game.scoreA = 7;
    session.simulation.possession.game.scoreB = 0;

    const result = advance(session, 'play', {
      kind: 'offense',
      concept: 'inside_run',
    });

    expect(result).toMatchObject({
      driveComplete: true,
      gameComplete: true,
    });
    expect(session.simulation.possession.game.winner?.id).toBe(1);
    const timeline = probabilityTimeline(session);
    expect(timeline[timeline.length - 1]).toMatchObject({
      clock: { period: 'regulation', quarter: 4, secondsLeft: 0 },
      probabilityA: 1,
      scoreA: 7,
      scoreB: 0,
      play: {
        header: result.plays[0].header,
        text: result.plays[0].text,
        timing: result.plays[0].timing,
      },
    });
    expect(session.driveRecords).toHaveLength(1);
    expect(session.playRecords).toHaveLength(2);
    expect(() => advance(session, 'play')).toThrow(
      'The game simulation is already complete.',
    );
    expect(session.driveRecords).toHaveLength(1);
    expect(session.playRecords).toHaveLength(2);
  });

  it.each([
    [0.5, 'made field goal', 3],
    [0.999, 'missed field goal', 0],
  ] as const)('answers an opening %s kick draw with a tying or winning field goal', (
    firstKickDraw,
    firstResult,
    firstScore,
  ) => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const session = createGameSimSession(buildFixture());
    enterOvertime(session);
    prepareFourthDown(session, 75, 10);
    random.mockReturnValueOnce(firstKickDraw);

    const first = advance(session, 'play');
    expect(first.drive.result).toBe(firstResult);
    expect(first.scoringPlay?.points ?? 0).toBe(firstScore);
    expect(first.gameComplete).toBe(false);
    expect(session.simulation.possession.overtimePossession).toBe(1);
    expect(session.simulation.possession.game.scoreA).toBe(firstScore);

    prepareFourthDown(session, 75);
    const reply = advance(session, 'play');
    expect(reply.drive.result).toBe('made field goal');
    expect(reply.scoringPlay).toMatchObject({ teamName: 'Beta', label: 'Field goal', points: 3, endZone: 'left' });
    const { game, overtimePossession } = session.simulation.possession;
    expect(game.scoreB).toBe(3);
    if (firstScore === 3) {
      expect(reply.gameComplete).toBe(false);
      expect(game.overtime).toBe(2);
      expect(overtimePossession).toBe(0);
    } else {
      expect(reply.gameComplete).toBe(true);
      expect(game.winner?.id).toBe(2);
    }
  });

  it('prompts the user to defend the CPU conversion after a touchdown cuts the deficit to eight', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.9);
    const fixture = buildFixture();
    fixture.league.info.team = fixture.simGame.teamB.name;
    const session = createGameSimSession(fixture);
    advance(session, 'play');
    const { driveState, possession } = session.simulation;
    const { game } = possession;
    game.quarter = 4;
    game.clockSecondsLeft = 367;
    game.scoreB = 14;
    driveState.fieldPosition = 99;

    const touchdown = advance(session, 'play', { kind: 'offense', concept: 'inside_run' });
    expect(touchdown.plays[0].result).toBe('touchdown');
    expect(game.clockSecondsLeft).toBeGreaterThan(300);
    expect(resolveGameSimDecisionPrompt({
      driveState,
      possession,
      userTeamId: session.context.userTeamId,
    })).toMatchObject({ type: 'try', side: 'defense', allowExtraPoint: false });

    const conversion = advance(session, 'play', { kind: 'try_defense', intent: 'loaded_box' });
    expect(conversion.plays[0].call).toMatchObject({
      kind: 'try',
      attempt: 'two_point',
      defense: 'loaded_box',
    });
  });

  it('goes for fourth down when the opening offense scored a touchdown and extra point', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.25);
    const session = createGameSimSession(buildFixture());
    enterOvertime(session);
    session.simulation.driveState.fieldPosition = 99;

    const touchdown = advance(session, 'play', { kind: 'offense', concept: 'inside_run' });
    expect(touchdown.plays[0].result).toBe('touchdown');
    advance(session, 'play', { kind: 'try', attempt: 'extra_point' });
    expect(session.simulation.possession.game.scoreA).toBe(7);
    expect(session.simulation.possession.overtimePossession).toBe(1);

    random.mockReturnValue(0.999);
    prepareFourthDown(session, 75, 10);
    const reply = advance(session, 'play');

    expect(reply.plays[0].call.kind).toBe('scrimmage');
    expect(reply.drive.result).toBe('turnover on downs');
    expect(reply.gameComplete).toBe(true);
    expect(session.simulation.possession.game.winner?.id).toBe(1);
  });

  it('ends overtime immediately on a pick-six by the first defense', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const tuning = structuredClone(SIM_TUNING);
    tuning.kickoffs.touchbackRate = 1;
    tuning.outcomes.punt.returnProbability = 0;
    Object.assign(tuning.outcomes.interception, {
      returnProbability: 1,
      maxReturnYards: 100,
      returnMean: 100,
      returnStdDev: 0,
    });
    tuning.outcomes.interception.depth.screen = { mean: 0, stdDev: 0 };
    withSimTuning(tuning, () => {
      const session = createGameSimSession(buildFixture());
      enterOvertime(session);
      random.mockReturnValueOnce(0.99).mockReturnValueOnce(0.99).mockReturnValueOnce(0);
      const result = advance(session, 'play', { kind: 'offense', concept: 'screen' });

      expect(result).toMatchObject({
        gameComplete: true,
        driveComplete: true,
        drive: { result: 'defensive return touchdown', scoreAAfter: 0, scoreBAfter: 6 },
      });
      expect(result.plays).toHaveLength(1);
      expect(session.simulation.possession.game.winner?.id).toBe(2);
    });
  });

  it('starts third overtime as paired two-point shootout tries', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    const session = createGameSimSession(buildFixture());
    enterOvertime(session);
    session.simulation.possession.game.overtime = 2;
    prepareFourthDown(session, 75);
    advance(session, 'play', { kind: 'special_teams', concept: 'field_goal' });
    prepareFourthDown(session, 75);

    const result = advance(session, 'play', {
      kind: 'special_teams',
      concept: 'field_goal',
    });

    expect(result.gameComplete).toBe(false);
    expect(session.simulation.possession.game.overtime).toBe(3);
    expect(session.simulation.possession.overtimePossession).toBe(0);
    expect(session.simulation.possession.offense.id).toBe(1);
    expect(session.simulation.driveState).toMatchObject({
      phase: 'try',
      tryOrigin: 'overtime_shootout',
      fieldPosition: TRY_FIELD_POSITION,
      down: 1,
    });
    const points = probabilityTimeline(session);
    expect(points[points.length - 1]).toMatchObject({ clock: { period: 'overtime', round: 3 } });
    expect(points[points.length - 1].probabilityA).toBeGreaterThan(0.5);
    expect(points[points.length - 1].probabilityA).toBeLessThan(0.6);
  });
});
