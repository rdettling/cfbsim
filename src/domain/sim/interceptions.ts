import type { InterceptionOutcome } from '../../types/sim';
import { createSeededRandom } from '../utils/random';
import type { PassConcept } from './concepts';
import { SIM_TUNING } from './config';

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
    return { outcome: 'interception', yards: 0, turnoverSpot: 80, returnYards: 0, touchback: true };
  }

  const returnYards = random.next() < tuning.returnProbability
    ? Math.max(0, Math.min(
        Math.round(random.normal(tuning.returnMean, tuning.returnStdDev)),
        tuning.maxReturnYards,
        catchSpot - 1,
      ))
    : 0;
  return {
    outcome: 'interception',
    yards: 0,
    turnoverSpot: catchSpot - returnYards,
    returnYards,
    touchback: false,
  };
};
