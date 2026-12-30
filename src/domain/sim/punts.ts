import { createSeededRandom } from '../utils/random';
import { SIM_TUNING } from './config';

export const resolvePunt = (playId: number, fieldPosition: number, punterRating: number) => {
  const tuning = SIM_TUNING.outcomes.punt;
  const yardsToGoal = 100 - fieldPosition;
  const ratingDifference = punterRating - SIM_TUNING.outcomes.specialistReferenceRating;
  const openFieldMean = tuning.netYardsMean + ratingDifference * tuning.yardsPerRatingPoint;
  const target = Math.min(openFieldMean, yardsToGoal - tuning.pinTarget);
  const random = createSeededRandom(playId).fork('punt');
  const netYards = Math.max(0, Math.round(random.normal(target, tuning.netYardsStdDev)));
  const touchback = netYards >= yardsToGoal;
  return {
    nextFieldPosition: touchback ? 20 : yardsToGoal - netYards,
    touchback,
  };
};
