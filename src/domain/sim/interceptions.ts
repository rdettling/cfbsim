import type { InterceptionOutcome } from '../../types/sim';
import { createSeededRandom } from '../utils/random';
import type { PassConcept } from './concepts';
import { SIM_TUNING } from './config';
import { resolveBallReturn } from './returns';

export const resolveInterception = (
  playId: number,
  concept: PassConcept,
  fieldPosition: number,
): InterceptionOutcome => {
  const tuning = SIM_TUNING.outcomes.interception;
  const depth = tuning.depth[concept];
  const random = createSeededRandom(playId).fork('interception');
  const catchSpot = Math.max(1, fieldPosition + Math.round(random.normal(depth.mean, depth.stdDev)));
  if (catchSpot >= 100) {
    return { outcome: 'interception', yards: 0, turnoverSpot: 80, return: null, touchback: true };
  }

  const ballReturn = random.next() < tuning.returnProbability
    ? resolveBallReturn(
        100 - catchSpot,
        Math.min(tuning.maxReturnYards, random.normal(tuning.returnMean, tuning.returnStdDev)),
        random,
        tuning,
      )
    : null;
  return {
    outcome: 'interception',
    yards: 0,
    turnoverSpot: catchSpot - (ballReturn?.yards ?? 0),
    return: ballReturn,
    touchback: false,
  };
};
