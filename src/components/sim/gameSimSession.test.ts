import { afterEach, describe, expect, it, vi } from 'vitest';
import { TRY_FIELD_POSITION } from '../../domain/sim/conversions';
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
    const result = advance(session, 'play', {
      kind: 'offense',
      concept: 'inside_run',
    });

    expect(result.plays).toHaveLength(1);
    expect(session.playRecords).toEqual(result.plays);
    expect(session.playRecords[0].driveId).toBe(result.drive.id);
    expect(session.playRecords[0].id).toBe(result.drive.id * 1000 + 1);
    expect(session.driveRecords).toHaveLength(result.driveComplete ? 1 : 0);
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
    expect(batched.probability.map(point => point.playText)).toEqual([
      null, ...batched.plays.map(play => play.text),
    ]);
    expect(batched.probability.map(point => point.playHeader)).toEqual([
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

  it('keeps a full seeded batch and spectator game identical through overtime', () => {
    const seed = 21;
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

    expect(batch.simGame.overtime).toBeGreaterThanOrEqual(3);
    expect(live.simulation.possession.game).toEqual(batch.simGame);
    expect(live.driveRecords).toEqual(drives.map(({ record }) => record));
    expect(live.playRecords).toEqual(drives.flatMap(({ plays }) => plays));
  });

  it('opens the second half with a kickoff to the other team after a punt at the horn', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const session = createGameSimSession(buildFixture());
    session.simulation.possession.game.quarter = 2;
    session.simulation.possession.game.clockSecondsLeft = 1;

    prepareFourthDown(session, 10);

    const result = advance(session, 'play', { kind: 'special_teams', concept: 'punt' });

    expect(result.driveComplete).toBe(true);
    expect(result.drive.result).toBe('punt');
    expect(session.simulation.possession.game.quarter).toBe(3);
    expect(session.simulation.driveState.drive).toMatchObject({ offenseId: 2, startingFP: 25 });
  });

  it('finalizes one terminal regulation session without duplicate records', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const session = createGameSimSession(buildFixture());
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
    expect(probabilityTimeline(session)[1]).toEqual({
      clock: { period: 'regulation', quarter: 4, secondsLeft: 0 },
      probabilityA: 1,
      scoreA: 7,
      scoreB: 0,
      playHeader: result.plays[0].header,
      playText: result.plays[0].text,
    });
    expect(session.driveRecords).toHaveLength(1);
    expect(session.playRecords).toHaveLength(1);
    expect(() => advance(session, 'play')).toThrow(
      'The game simulation is already complete.',
    );
    expect(session.driveRecords).toHaveLength(1);
    expect(session.playRecords).toHaveLength(1);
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
    expect(first.gameComplete).toBe(false);
    expect(session.simulation.possession.overtimePossession).toBe(1);
    expect(session.simulation.possession.game.scoreA).toBe(firstScore);

    prepareFourthDown(session, 75);
    const reply = advance(session, 'play');
    expect(reply.drive.result).toBe('made field goal');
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
