import { describe, expect, it, vi } from 'vitest';
import { buildTestTeam } from '../../test/fixtures';
import type { SimGame } from '../../types/sim';
import { SIM_TUNING, withSimTuning } from './config';
import {
  chooseAutomaticOffensePlan,
  type AutomaticOffenseSituation,
} from './playcalling';

const offense = buildTestTeam({ id: 1, name: 'Alpha' });
const defense = buildTestTeam({ id: 2, name: 'Beta' });

const buildSituation = (
  overrides: Partial<AutomaticOffenseSituation> = {},
): AutomaticOffenseSituation => ({
  game: {
    id: 7,
    teamA: offense,
    teamB: defense,
    timeoutsRemainingA: 3,
    timeoutsRemainingB: 3,
  } as SimGame,
  offense,
  defense,
  offenseLead: 0,
  down: 4,
  yardsLeft: 10,
  fieldPosition: 25,
  overtimePossession: null,
  kickerRating: 75,
  clock: { quarter: 1, secondsLeft: 900, clockRunning: false },
  automaticOffenseIntent: 'standard',
  ...overrides,
});

const plan = (
  overrides: Partial<AutomaticOffenseSituation>,
  timeout: 'auto' | 'use' | 'hold' = 'auto',
) => chooseAutomaticOffensePlan(buildSituation(overrides), timeout);

const action = (overrides: Partial<AutomaticOffenseSituation>) => plan(overrides).action;

describe('automatic offensive decisions', () => {
  it.each([
    [40, 1, { kind: 'special_teams', concept: 'punt' }],
    [41, 2, { kind: 'scrimmage', offense: 'auto' }],
    [41, 3, { kind: 'special_teams', concept: 'punt' }],
    [50, 2, { kind: 'scrimmage', offense: 'auto' }],
    [50, 3, { kind: 'special_teams', concept: 'punt' }],
    [51, 3, { kind: 'scrimmage', offense: 'auto' }],
    [51, 4, { kind: 'special_teams', concept: 'punt' }],
    [62, 3, { kind: 'scrimmage', offense: 'auto' }],
    [62, 4, { kind: 'special_teams', concept: 'punt' }],
    [63, 4, { kind: 'special_teams', concept: 'field_goal' }],
    [63, 5, { kind: 'special_teams', concept: 'field_goal' }],
  ] as const)(
    'preserves the normal fourth-down chart at field position %i and distance %i',
    (fieldPosition, yardsLeft, expected) => {
      expect(action({ fieldPosition, yardsLeft })).toEqual(expected);
    },
  );

  it.each([
    [0, 4, 75, 10, 0, 'field_goal'],
    [0, 4, 75, 1, 0, 'go'],
    [0, 4, 62, 18, 0, 'go'],
    [1, 4, 75, 10, -7, 'go'],
    [1, 4, 75, 10, -4, 'go'],
    [1, 4, 75, 1, -3, 'field_goal'],
    [1, 4, 75, 1, 0, 'field_goal'],
    [1, 4, 62, 18, -3, 'go'],
    [1, 3, 75, 10, 0, 'go'],
  ] as const)(
    'calls overtime possession %i, down %i at %i with %i to go and lead %i: %s',
    (overtimePossession, down, fieldPosition, yardsLeft, offenseLead, expected) => {
      const overtimePlan = plan({
        overtimePossession,
        down,
        fieldPosition,
        yardsLeft,
        offenseLead,
        clock: { quarter: 4, secondsLeft: 0, clockRunning: false },
      });
      expect(overtimePlan).toEqual({
        action: expected === 'go'
          ? { kind: 'scrimmage', offense: 'auto' }
          : { kind: 'special_teams', concept: 'field_goal' },
        tempo: 'normal',
        offenseTimeoutRequest: null,
        intentAfterPlay: 'standard',
      });
    },
  );

  it('uses the kicker’s make probability to set fourth-down range', () => {
    const fourthDown = { fieldPosition: 63, yardsLeft: 4 };
    expect(action({ ...fourthDown, kickerRating: 50 }))
      .toEqual({ kind: 'special_teams', concept: 'punt' });
    expect(action({ ...fourthDown, kickerRating: 95 }))
      .toEqual({ kind: 'special_teams', concept: 'field_goal' });
  });

  it('uses the live score and clock for final-possession fourth downs', () => {
    const late = {
      clock: { quarter: 4 as const, secondsLeft: 60, clockRunning: false },
      down: 4,
      yardsLeft: 10,
    };
    expect(action({ ...late, fieldPosition: 20, offenseLead: -1 })).toEqual({
      kind: 'scrimmage',
      offense: 'auto',
    });
    expect(action({ ...late, fieldPosition: 70, offenseLead: -2 })).toEqual({
      kind: 'special_teams',
      concept: 'field_goal',
    });
    expect(action({ ...late, fieldPosition: 70, offenseLead: -4 })).toEqual({
      kind: 'scrimmage',
      offense: 'auto',
    });
  });

  it.each([1, 2, 3, 4])(
    'kicks on down %i when the guaranteed final snap can win the game',
    down => {
      expect(action({
        down,
        yardsLeft: 1,
        fieldPosition: 82,
        offenseLead: -2,
        clock: { quarter: 4, secondsLeft: 3, clockRunning: true },
      })).toEqual({ kind: 'special_teams', concept: 'field_goal' });
    },
  );

  it.each([
    [0, 82, 75, { kind: 'special_teams', concept: 'field_goal' }],
    [-3, 65, 59, { kind: 'special_teams', concept: 'field_goal' }],
    [-3, 99, 75, { kind: 'scrimmage', offense: 'inside_run' }],
    [-3, 48, 75, { kind: 'scrimmage', offense: 'deep_pass' }],
    [-4, 82, 75, { kind: 'scrimmage', offense: 'deep_pass' }],
    [-7, 20, 75, { kind: 'scrimmage', offense: 'deep_pass' }],
    [-8, 99, 75, { kind: 'scrimmage', offense: 'inside_run' }],
  ] as const)('weighs the final snap at margin %i, field position %i, kicker %i', (
    offenseLead, fieldPosition, kickerRating, expected,
  ) => {
    expect(plan({
      down: 2,
      offenseLead,
      fieldPosition,
      kickerRating,
      clock: { quarter: 4, secondsLeft: 1, clockRunning: true },
    })).toMatchObject({ action: expected, offenseTimeoutRequest: null });
  });

  it('keeps final-snap comparisons out of the gameplay random stream', () => {
    const random = vi.spyOn(Math, 'random');
    try {
      const finalSnap = {
        offenseLead: -3,
        fieldPosition: 65,
        kickerRating: 59,
        clock: { quarter: 4 as const, secondsLeft: 1, clockRunning: false },
      };
      const expected = plan(finalSnap);
      expect(plan(finalSnap)).toEqual(expected);
      expect(random).not.toHaveBeenCalled();
    } finally {
      random.mockRestore();
    }
  });

  it('uses the normal range when a scrimmage play can leave time on the clock', () => {
    expect(action({
      down: 2,
      fieldPosition: 65,
      kickerRating: 59,
      offenseLead: -3,
      clock: {
        quarter: 4,
        secondsLeft: SIM_TUNING.clock.liveBallSeconds.scrimmage.min + 1,
        clockRunning: false,
      },
    })).toEqual({ kind: 'scrimmage', offense: 'auto' });
  });

  it('coordinates a setup run, delayed timeout, and pending kick', () => {
    const closeout = plan({
      down: 1,
      fieldPosition: 77,
      offenseLead: 0,
      clock: { quarter: 4, secondsLeft: 33, clockRunning: false },
    });
    expect(closeout).toEqual({
      action: { kind: 'scrimmage', offense: 'inside_run' },
      tempo: 'normal',
      offenseTimeoutRequest: { side: 'offense', timing: 'drain_to', targetSeconds: 3 },
      intentAfterPlay: 'field_goal_kick_next',
    });
    expect(plan({
      down: 2,
      fieldPosition: 62,
      offenseLead: 0,
      clock: { quarter: 4, secondsLeft: 20, clockRunning: false },
      automaticOffenseIntent: 'field_goal_kick_next',
    }).action).toEqual({ kind: 'special_teams', concept: 'field_goal' });
  });

  it('kicks without automatic timeout authority and honors explicit timeout use', () => {
    const situation = {
      down: 1,
      fieldPosition: 77,
      offenseLead: 0,
      clock: { quarter: 4 as const, secondsLeft: 33, clockRunning: false },
    };
    expect(plan(situation, 'hold').action).toEqual({
      kind: 'special_teams',
      concept: 'field_goal',
    });
    expect(plan(situation, 'use')).toMatchObject({
      action: { kind: 'scrimmage', offense: 'inside_run' },
      offenseTimeoutRequest: { side: 'offense', timing: 'immediate' },
    });
    expect(plan({ ...situation, down: 4 }).action).toEqual({
      kind: 'special_teams',
      concept: 'field_goal',
    });
  });

  it('derives the closeout boundary and normal chart from tuning', () => {
    const tuning = structuredClone(SIM_TUNING);
    tuning.clock.liveBallSeconds.scrimmage.max = 10;
    tuning.clock.runoffSeconds.runOrSack.max = 40;
    tuning.playcalling.fourthDown.midfieldGoMaxYards = 1;

    withSimTuning(tuning, () => {
      expect(plan({
        down: 1,
        fieldPosition: 82,
        offenseLead: 0,
        clock: { quarter: 4, secondsLeft: 50, clockRunning: false },
      }).action).toEqual({ kind: 'scrimmage', offense: 'inside_run' });
      expect(action({
        down: 1,
        fieldPosition: 82,
        offenseLead: 0,
        clock: { quarter: 4, secondsLeft: 51, clockRunning: false },
      })).toEqual({ kind: 'scrimmage', offense: 'auto' });
      expect(action({ fieldPosition: 45, yardsLeft: 2 })).toEqual({
        kind: 'special_teams',
        concept: 'punt',
      });
    });
    expect(SIM_TUNING.clock.liveBallSeconds.scrimmage.max).toBe(8);
    expect(SIM_TUNING.playcalling.fourthDown.midfieldGoMaxYards).toBe(2);
  });
});
