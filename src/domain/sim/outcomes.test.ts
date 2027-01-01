import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildTestTeam } from '../../test/fixtures';
import { SIM_TUNING, withSimTuning } from './config';
import {
  simPass,
  simRun,
  type SimOutcomeContext,
} from './outcomes';

const offense = buildTestTeam({ id: 1, offense: 75, defense: 75 });
const defense = buildTestTeam({ id: 2, offense: 75, defense: 75 });

const mockRunRandomness = () => vi.spyOn(Math, 'random')
  .mockReturnValueOnce(0.99)
  .mockReturnValueOnce(0.5)
  .mockReturnValueOnce(0.25);

const mockPassRandomness = () => vi.spyOn(Math, 'random')
  .mockReturnValueOnce(0.99)
  .mockReturnValueOnce(0)
  .mockReturnValueOnce(0.99)
  .mockReturnValueOnce(0.5)
  .mockReturnValueOnce(0.25);

afterEach(() => vi.restoreAllMocks());

describe('simulation outcomes', () => {
  it('samples interception location without changing the passing draws or credited yards', () => {
    const random = vi.spyOn(Math, 'random')
      .mockReturnValueOnce(0.99)
      .mockReturnValueOnce(0.99)
      .mockReturnValueOnce(0);
    const result = simPass(
      'deep_pass', 'base', 40, { kind: 'scrimmage', playId: 1, down: 1, yardsLeft: 10 }, offense, defense,
    );
    expect(result).toMatchObject({ outcome: 'interception', yards: 0 });
    expect(random).toHaveBeenCalledTimes(3);
  });

  it('reduces rushing gains toward the goal line without a jump at the twenty', () => {
    const tuning = structuredClone(SIM_TUNING);
    const sample = (fieldPosition: number) => withSimTuning(tuning, () => {
      const random = vi.fn().mockReturnValueOnce(0.99).mockReturnValueOnce(0.5).mockReturnValueOnce(0.25);
      return simRun(
        'inside_run', 'base', fieldPosition, { kind: 'scrimmage', playId: 1, down: 1, yardsLeft: 10 },
        offense, defense, undefined, random,
      );
    });
    tuning.outcomes.run.baseMean = 6;
    tuning.outcomes.run.positiveMultiplier = 0;

    expect(sample(79).yards).toBe(sample(80).yards);
    expect(sample(80).yards).toBe(sample(81).yards);
    expect(sample(90).yards).toBeLessThan(sample(80).yards);
    expect(sample(95).yards).toBeLessThan(sample(90).yards);
  });

  it.each(['run', 'pass'] as const)('uses the same goal-line adjustment on a try and a scrimmage %s', playType => {
    const tuning = structuredClone(SIM_TUNING);
    tuning.outcomes.run.baseMean = 4;
    tuning.outcomes.run.positiveMultiplier = 0;
    tuning.outcomes.pass.baseMean = 4;
    tuning.outcomes.pass.positiveMultiplier = 0;
    const sample = (context: SimOutcomeContext) => withSimTuning(tuning, () => {
      if (playType === 'run') {
        mockRunRandomness();
        return simRun('inside_run', 'base', 97, context, offense, defense);
      }
      mockPassRandomness();
      return simPass('intermediate_pass', 'base', 97, context, offense, defense);
    });

    const scrimmage = sample({ kind: 'scrimmage', playId: 1, down: 1, yardsLeft: 3 });
    vi.restoreAllMocks();
    const attempt = sample({ kind: 'try' });

    expect(scrimmage).toEqual({ outcome: playType, yards: 2 });
    expect(attempt).toEqual(scrimmage);
  });

  it('eases the goal-line penalty when the offense has a stronger matchup', () => {
    const tuning = structuredClone(SIM_TUNING);
    tuning.outcomes.run.baseMean = 4.4;
    tuning.outcomes.run.positiveMultiplier = 0;
    const sample = (offenseRating: number) => withSimTuning(tuning, () => {
      const random = vi.fn().mockReturnValueOnce(0.99).mockReturnValueOnce(0.5).mockReturnValueOnce(0.25);
      return simRun('inside_run', 'base', 97, { kind: 'try' },
        { ...offense, offense: offenseRating }, defense, undefined, random);
    });

    expect(sample(75)).toEqual({ outcome: 'run', yards: 2 });
    expect(sample(95)).toEqual({ outcome: 'touchdown', yards: 3 });
  });

  it('applies third-down shaping without consuming additional randomness', () => {
    const tuning = structuredClone(SIM_TUNING);
    tuning.outcomes.drive.thirdDownPositiveYardsMultiplier = 1.25;
    const sample = (down: 2 | 3 | 4) => withSimTuning(tuning, () => {
      const random = mockRunRandomness();
      const result = simRun(
        'inside_run', 'base', 50, { kind: 'scrimmage', playId: 1, down, yardsLeft: 10 }, offense, defense,
      );
      return { result, calls: random.mock.calls.length };
    });

    const second = sample(2);
    vi.restoreAllMocks();
    const third = sample(3);
    vi.restoreAllMocks();
    const fourth = sample(4);

    expect(third.result.yards).toBeGreaterThan(second.result.yards);
    expect(fourth.result.yards).toBe(second.result.yards);
    expect([second.calls, third.calls, fourth.calls]).toEqual([3, 3, 3]);
  });

  it('composes third-down and goal-line shaping', () => {
    const tuning = structuredClone(SIM_TUNING);
    tuning.outcomes.drive.thirdDownPositiveYardsMultiplier = 1.25;
    tuning.outcomes.goalLine.halfEffectYards = 6;
    tuning.outcomes.goalLine.runMeanMultiplier = 0.5;
    tuning.outcomes.run.baseMean = 5;
    tuning.outcomes.run.positiveMultiplier = 0;
    const sample = (down: 2 | 3) => withSimTuning(tuning, () => {
      mockRunRandomness();
      return simRun(
        'inside_run', 'base', 94, { kind: 'scrimmage', playId: 1, down, yardsLeft: 6 }, offense, defense,
      );
    });

    const second = sample(2);
    vi.restoreAllMocks();
    const third = sample(3);

    expect(second.yards).toBe(4);
    expect(third.yards).toBe(5);
  });

  it('pulls back a marginal late-down rush while preserving a breakaway', () => {
    const tuning = structuredClone(SIM_TUNING);
    tuning.outcomes.run.positiveMultiplier = 0;
    const sample = (down: 2 | 3 | 4) => withSimTuning(tuning, () => {
      const random = vi.fn().mockReturnValueOnce(0.99).mockReturnValueOnce(0.5).mockReturnValueOnce(0.25);
      return simRun('inside_run', 'base', 55, { kind: 'scrimmage', playId: 1, down, yardsLeft: 3 },
        offense, defense, undefined, random);
    });

    tuning.outcomes.run.baseMean = 3;
    expect(sample(2).yards).toBeGreaterThanOrEqual(3);
    expect(sample(3).yards).toBe(2);
    expect(sample(4).yards).toBe(2);
    tuning.outcomes.run.baseMean = 10;
    expect(sample(3).yards).toBeGreaterThanOrEqual(sample(2).yards - 1);
  });

  it('does not shape negative third-down gains or untimed tries', () => {
    const tuning = structuredClone(SIM_TUNING);
    tuning.outcomes.drive.thirdDownPositiveYardsMultiplier = 1.25;
    tuning.outcomes.run.baseMean = -2;
    tuning.outcomes.run.positiveMultiplier = 0;
    const sample = (context: SimOutcomeContext) => withSimTuning(tuning, () => {
      mockRunRandomness();
      return simRun('inside_run', 'base', 50, context, offense, defense);
    });

    const second = sample({ kind: 'scrimmage', playId: 1, down: 2, yardsLeft: 2 });
    vi.restoreAllMocks();
    const third = sample({ kind: 'scrimmage', playId: 1, down: 3, yardsLeft: 2 });
    expect(third.yards).toBe(second.yards);

    vi.restoreAllMocks();
    tuning.outcomes.run.baseMean = 4;
    const attempt = sample({ kind: 'try' });
    expect(attempt.yards).toBe(4);
  });
});
