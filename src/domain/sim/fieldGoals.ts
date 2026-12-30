import { SIM_TUNING } from './config';

const interpolate = (
  value: number,
  startValue: number,
  endValue: number,
  startProbability: number,
  endProbability: number,
) => startProbability + (value - startValue) / (endValue - startValue)
  * (endProbability - startProbability);

export const fieldGoalProbability = (distance: number, kickerRating: number) => {
  const tuning = SIM_TUNING.outcomes.fieldGoal;
  const ratingDifference = kickerRating - SIM_TUNING.outcomes.specialistReferenceRating;
  const effectiveDistance = distance - ratingDifference * tuning.yardsPerRatingPoint;
  let probability = tuning.shortProbability;
  if (effectiveDistance > tuning.extremeDistance) {
    probability = interpolate(
      effectiveDistance,
      tuning.extremeDistance,
      tuning.zeroProbabilityDistance,
      tuning.extremeProbability,
      0,
    );
  } else if (effectiveDistance > tuning.longDistance) {
    probability = interpolate(
      effectiveDistance,
      tuning.longDistance,
      tuning.extremeDistance,
      tuning.longProbability,
      tuning.extremeProbability,
    );
  } else if (effectiveDistance > tuning.mediumDistance) {
    probability = interpolate(
      effectiveDistance,
      tuning.mediumDistance,
      tuning.longDistance,
      tuning.mediumProbability,
      tuning.longProbability,
    );
  } else if (effectiveDistance > tuning.shortMaxDistance) {
    probability = interpolate(
      effectiveDistance,
      tuning.shortMaxDistance,
      tuning.mediumDistance,
      tuning.shortProbability,
      tuning.mediumProbability,
    );
  }
  const ratingMultiplier = 1 + ratingDifference * tuning.accuracyPerRatingPoint;
  return Math.min(1, Math.max(0, probability * tuning.accuracyMultiplier * ratingMultiplier));
};

export const fieldGoalDistance = (fieldPosition: number) => 100 - fieldPosition + 17;

export const fieldGoalInRange = (fieldPosition: number, kickerRating: number) =>
  fieldGoalProbability(fieldGoalDistance(fieldPosition), kickerRating)
    >= SIM_TUNING.playcalling.fourthDown.minimumFieldGoalProbability;

export const fieldGoal = (fieldPosition: number, kickerRating: number) =>
  Math.random() < fieldGoalProbability(fieldGoalDistance(fieldPosition), kickerRating);
