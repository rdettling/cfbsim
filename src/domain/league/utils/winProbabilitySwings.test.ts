import { describe, expect, it } from 'vitest';
import type { WinProbabilityPoint } from '../../sim/winProbabilityTimeline';
import { measureWinProbabilitySwings } from './winProbabilitySwings';

const point = (probabilityA: number, scoreA = 0, scoreB = 0): WinProbabilityPoint => ({
  probabilityA,
  scoreA,
  scoreB,
  clock: { period: 'regulation', quarter: 4, secondsLeft: 1 },
  playHeader: null,
  playText: null,
});

describe('win probability swings', () => {
  it('scores big swings in both directions and gives routine endings no extra credit', () => {
    const chaos = measureWinProbabilitySwings([
      point(0.2), point(0.21), point(0.8), point(0.25), point(0.9, 21, 20), point(1, 21, 20),
    ], true);
    expect(chaos.biggestRise).toBeCloseTo(0.65);
    expect(chaos.biggestFall).toBeCloseTo(0.55);
    expect(chaos.score).toBeCloseTo(0.59 ** 2 + 0.55 ** 2 + 0.65 ** 2);
  });

  it('credits a lead-taking walk-off', () => {
    const result = measureWinProbabilitySwings([
      point(0.62), point(0.9, 21, 7), point(0.98, 28, 17), point(0.7, 28, 24), point(0, 28, 30),
    ], false);
    expect(result.biggestRise).toBeCloseTo(0.7);
  });
});
