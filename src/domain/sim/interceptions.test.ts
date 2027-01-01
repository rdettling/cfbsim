import { describe, expect, it } from 'vitest';
import { SIM_TUNING, withSimTuning } from './config';
import { resolveInterception } from './interceptions';

describe('interception placement', () => {
  it('puts the same defender farther downfield on a deep pass than a quick pass', () => {
    const tuning = structuredClone(SIM_TUNING);
    tuning.outcomes.interception.returnProbability = 0;
    withSimTuning(tuning, () => {
      const quick = resolveInterception(1, 'quick_pass', 40);
      const deep = resolveInterception(1, 'deep_pass', 40);

      expect(deep).toEqual(resolveInterception(1, 'deep_pass', 40));
      expect(deep.turnoverSpot).toBeGreaterThan(quick.turnoverSpot);
      expect(quick.return).toBeNull();
    });
  });

  it('lets a long return reach the end zone without crediting offensive yards', () => {
    const tuning = structuredClone(SIM_TUNING);
    Object.assign(tuning.outcomes.interception, {
      returnProbability: 1,
      returnMean: 30,
      returnStdDev: 0,
    });
    tuning.outcomes.interception.depth.screen = { mean: 0, stdDev: 0 };

    expect(withSimTuning(tuning, () => resolveInterception(1, 'screen', 5))).toEqual({
      outcome: 'interception', yards: 0, turnoverSpot: 0,
      return: { startFP: 95, yards: 5 }, touchback: false,
    });
  });
});
