import { describe, expect, it } from 'vitest';
import { estimateWinProbability, predict, type WinProbabilityModel } from '../../../src/domain/sim/winProbability';
import type { WinProbabilitySnap } from '../../../src/types/sim';
import { fitLogistic, type Sample } from './model';

describe('win probability fitting', () => {
  it('recovers a known relationship from mixed outcomes with opposite feature signs', () => {
    const samples: Sample[] = [];
    for (const [feature, wins] of [[-1, 20], [1, 80]]) {
      for (let index = 0; index < 100; index++) {
        samples.push({ features: [feature], winnerA: Number(index < wins) });
      }
    }

    const coefficients = fitLogistic(samples, 1);
    expect(predict(coefficients, [-1])).toBeCloseTo(0.2, 2);
    expect(predict(coefficients, [1])).toBeCloseTo(0.8, 2);
  });

  it('keeps coefficients finite for a sample perfectly separated by one feature', () => {
    const coefficients = fitLogistic([
      { features: [-1, 0], winnerA: 0 },
      { features: [1, 0], winnerA: 1 },
    ], 2);

    expect(coefficients.every(Number.isFinite)).toBe(true);
    expect(predict(coefficients, [1, 0])).toBeGreaterThan(0.9);
    expect(coefficients[1]).toBe(0);
  });
});

describe('overtime shootout prediction', () => {
  const state: WinProbabilitySnap = {
    phase: 'try',
    clock: { period: 'overtime', round: 3 },
    possession: 'A',
    scoreA: 28,
    scoreB: 28,
    fieldPosition: 97,
    down: 1,
    yardsToGo: 3,
  };

  it('accounts for the repeat round after matching attempts', () => {
    const model: WinProbabilityModel = { regulation: { full: [] }, overtime: {
      first: [], second: [], shootout: { first: 0.5, replyAfterMiss: 0.5, replyAfterMake: 0.5 },
    } };
    expect(estimateWinProbability(model, 0.5, state)).toBe(0.5);
    expect(estimateWinProbability(model, 0.5, { ...state, possession: 'B', scoreA: 30 })).toBe(0.75);
    expect(estimateWinProbability(model, 0.5, { ...state, possession: 'B' })).toBe(0.25);
  });

  it('weighs the second attempt differently when the first team converted', () => {
    const model: WinProbabilityModel = { regulation: { full: [] }, overtime: {
      first: [], second: [], shootout: { first: 0.5, replyAfterMiss: 0.5, replyAfterMake: 0.8 },
    } };
    expect(estimateWinProbability(model, 0.5, state)).toBeCloseTo(2 / 7);
    expect(estimateWinProbability(model, 0.5, { ...state, possession: 'B', scoreA: 30 })).toBeCloseTo(3 / 7);
  });
});
