import { afterEach, describe, expect, it, vi } from 'vitest';
import { SIM_TUNING, withSimTuning } from './config';
import { fieldGoal, fieldGoalProbability } from './fieldGoals';

afterEach(() => vi.restoreAllMocks());

describe('field goals', () => {
  it('uses a continuous bounded monotonic field-goal curve', () => {
    const tuning = structuredClone(SIM_TUNING);
    tuning.outcomes.fieldGoal.accuracyMultiplier = 1;
    const probabilities = withSimTuning(tuning, () => {
      expect(fieldGoalProbability(20, 75)).toBeCloseTo(0.97);
      expect(fieldGoalProbability(30, 75)).toBeCloseTo(0.97);
      expect(fieldGoalProbability(40, 75)).toBeCloseTo(0.88);
      expect(fieldGoalProbability(50, 75)).toBeCloseTo(0.7);
      expect(fieldGoalProbability(60, 75)).toBeCloseTo(0.4);
      expect(fieldGoalProbability(65, 75)).toBeCloseTo(0.2);
      expect(fieldGoalProbability(70, 75)).toBe(0);
      expect(fieldGoalProbability(100, 75)).toBe(0);
      return Array.from({ length: 81 }, (_, index) => (
        fieldGoalProbability(20 + index, 75)
      ));
    });
    expect(probabilities.every(Number.isFinite)).toBe(true);
    expect(probabilities.every(value => value >= 0 && value <= 1)).toBe(true);
    expect(probabilities.every((value, index) => (
      index === 0 || value <= probabilities[index - 1]
    ))).toBe(true);
  });

  it('improves short-kick accuracy and extends the distance with a chance to score', () => {
    expect(fieldGoalProbability(25, 95)).toBeGreaterThan(fieldGoalProbability(25, 50));
    expect(fieldGoalProbability(70, 95)).toBeGreaterThan(0);
    expect(fieldGoalProbability(70, 50)).toBe(0);

    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    expect(fieldGoal(63, 50)).toBe(false);
    expect(fieldGoal(63, 95)).toBe(true);
  });

  it('uses exactly one football random draw for every field-goal attempt', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.5);
    expect(fieldGoal(90, 75)).toBe(true);
    expect(random).toHaveBeenCalledTimes(1);

    random.mockClear();
    expect(fieldGoal(40, 75)).toBe(false);
    expect(random).toHaveBeenCalledTimes(1);
  });
});
