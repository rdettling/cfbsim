import { createSeededRandom } from '../utils/random';
import { SIM_TUNING } from './config';
import { resolveBallReturn } from './returns';

export const resolvePunt = (playId: number, fieldPosition: number, punterRating: number) => {
  const tuning = SIM_TUNING.outcomes.punt;
  const yardsToGoal = 100 - fieldPosition;
  const ratingDifference = punterRating - SIM_TUNING.outcomes.specialistReferenceRating;
  const openFieldMean = tuning.grossYardsMean + ratingDifference * tuning.yardsPerRatingPoint;
  const target = Math.min(openFieldMean, yardsToGoal - tuning.pinTarget);
  const random = createSeededRandom(playId).fork('punt');
  const grossYards = Math.max(1, Math.round(random.normal(target, tuning.grossYardsStdDev)));
  if (grossYards >= yardsToGoal) {
    return { nextFieldPosition: 20, touchback: true, return: null, grossYards: yardsToGoal };
  }
  const catchSpot = yardsToGoal - grossYards;
  const ballReturn = random.next() < tuning.returnProbability
    ? resolveBallReturn(catchSpot, random.normal(tuning.returnMean, tuning.returnStdDev), random, tuning)
    : null;
  return {
    nextFieldPosition: catchSpot + (ballReturn?.yards ?? 0),
    touchback: false,
    return: ballReturn,
    grossYards,
  };
};
