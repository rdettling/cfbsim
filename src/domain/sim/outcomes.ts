import type { Team } from '../../types/domain';
import type { DefensiveIntent } from '../../types/db';
import type { ScrimmageOutcome, SimGame } from '../../types/sim';
import { HOME_FIELD_ADVANTAGE } from '../odds';
import { createSeededRandom } from '../utils/random';
import { SIM_TUNING } from './config';
import type { PassConcept, RunConcept } from './concepts';
import { defensiveProfile } from './defensiveIntents';
import { resolveInterception } from './interceptions';

export type SimOutcomeContext =
  | { kind: 'scrimmage'; playId: number; down: 1 | 2 | 3 | 4; yardsLeft: number }
  | { kind: 'try' };

const gaussian = (mean: number, stdDev: number, random: () => number) => {
  let u = 0;
  let v = 0;
  while (u === 0) u = random();
  while (v === 0) v = random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) * stdDev + mean;
};

const adjustedRatings = (offense: Team, defense: Team, game?: SimGame) => {
  let offenseRating = offense.offense;
  let defenseRating = defense.defense;
  if (game && !game.neutralSite && game.homeTeam) {
    if (game.homeTeam.id === offense.id) offenseRating += HOME_FIELD_ADVANTAGE;
    if (game.homeTeam.id === defense.id) defenseRating += HOME_FIELD_ADVANTAGE;
  }
  return { offenseRating, defenseRating };
};

const ratingMultiplier = (offense: Team, defense: Team, game?: SimGame) => {
  const { offenseRating, defenseRating } = adjustedRatings(offense, defense, game);
  const ratingDiff = offenseRating - defenseRating;
  return 1 + (ratingDiff / SIM_TUNING.outcomes.yardsDiffDivisor);
};

const executionFactor = (offense: Team, defense: Team, game?: SimGame) => {
  const { offenseRating, defenseRating } = adjustedRatings(offense, defense, game);
  const ratingDiff = offenseRating - defenseRating;
  return ratingDiff / SIM_TUNING.outcomes.executionDiffDivisor;
};

const goalLinePressure = (fieldPosition: number) => {
  const distance = (100 - fieldPosition) / SIM_TUNING.outcomes.goalLine.halfEffectYards;
  return 1 / (1 + distance ** 4);
};

const goalLineMultiplier = (fieldPosition: number, multiplierAtGoalLine: number, matchupMultiplier: number) => {
  const evenMatchup = 1 - (1 - multiplierAtGoalLine) * goalLinePressure(fieldPosition);
  return evenMatchup ** (1 / matchupMultiplier);
};

// A small loss that rounds to zero is recorded as zero yards.
const roundYards = (yards: number) => Math.round(yards) + 0;

const passYards = (
  concept: PassConcept,
  intent: DefensiveIntent,
  fieldPosition: number,
  context: SimOutcomeContext,
  offense: Team,
  defense: Team,
  game: SimGame | undefined,
  random: () => number,
) => {
  const profile = SIM_TUNING.concepts.pass[concept];
  const defenseProfile = defensiveProfile(intent, concept);
  const meanYardage = SIM_TUNING.outcomes.pass.baseMean
    * profile.meanMultiplier
    * defenseProfile.meanMultiplier;
  const rawYardage = gaussian(
    meanYardage,
    SIM_TUNING.outcomes.pass.stdDev
      * profile.stdDevMultiplier
      * defenseProfile.stdDevMultiplier,
    random,
  );
  if (rawYardage < 0) return roundYards(rawYardage);
  const multiplied = rawYardage + SIM_TUNING.outcomes.pass.positiveMultiplier
    * profile.positiveMultiplier
    * defenseProfile.positiveMultiplier
    * (rawYardage ** SIM_TUNING.outcomes.passPositivePower);
  const ratingMult = ratingMultiplier(offense, defense, game);
  const goalLine = goalLineMultiplier(
    fieldPosition, SIM_TUNING.outcomes.goalLine.passPositiveYardsMultiplier, ratingMult,
  );
  const driveMultiplier = context.kind === 'scrimmage' && context.down === 3
    ? SIM_TUNING.outcomes.drive.thirdDownPositiveYardsMultiplier
    : 1;
  const adjusted = multiplied > 0
    ? multiplied * goalLine * driveMultiplier * ratingMult
    : multiplied;
  return Math.min(roundYards(adjusted), 99);
};

const sackYards = (random: () => number) => Math.min(
  Math.round(gaussian(SIM_TUNING.outcomes.sack.baseMean, SIM_TUNING.outcomes.sack.stdDev, random)),
  0
);

const shapeShortYardageRun = (yards: number, fieldPosition: number, context: SimOutcomeContext) => {
  if (context.kind !== 'scrimmage' || context.down < 3) return yards;

  const {
    halfEffectYards, stuffedGainMultiplier, oneYardGainMultiplier, breakawayYards, breakawayGainMultiplier,
  } = SIM_TUNING.outcomes.drive.shortYardageRun;
  const pressure = (1 - goalLinePressure(fieldPosition)) / (1 + (context.yardsLeft / halfEffectYards) ** 6);
  // The front contests the last yards to the sticks. Bigger gains escape that traffic.
  const yardsPastStop = Math.max(0, yards - (context.yardsLeft - 1));
  const contestedGain = stuffedGainMultiplier + (oneYardGainMultiplier - stuffedGainMultiplier) / context.yardsLeft ** 2;
  const breakaway = (yardsPastStop / breakawayYards) ** 4;
  const multiplier = (contestedGain + breakaway * breakawayGainMultiplier) / (1 + breakaway);
  return yards + yardsPastStop * pressure * (multiplier - 1);
};

const runYards = (
  concept: RunConcept,
  intent: DefensiveIntent,
  fieldPosition: number,
  context: SimOutcomeContext,
  offense: Team,
  defense: Team,
  game: SimGame | undefined,
  sampleYards: (mean: number, stdDev: number) => number,
) => {
  const profile = SIM_TUNING.concepts.run[concept];
  const defenseProfile = defensiveProfile(intent, concept);
  const ratingMult = ratingMultiplier(offense, defense, game);
  const meanYardage = SIM_TUNING.outcomes.run.baseMean
    * profile.meanMultiplier
    * defenseProfile.meanMultiplier
    * goalLineMultiplier(fieldPosition, SIM_TUNING.outcomes.goalLine.runMeanMultiplier, ratingMult);
  const rawYardage = sampleYards(
    meanYardage,
    SIM_TUNING.outcomes.run.stdDev
      * profile.stdDevMultiplier
      * defenseProfile.stdDevMultiplier,
  );
  if (rawYardage < 0) return roundYards(rawYardage);
  const multiplied = rawYardage + SIM_TUNING.outcomes.run.positiveMultiplier
    * profile.positiveMultiplier
    * defenseProfile.positiveMultiplier
    * (rawYardage ** SIM_TUNING.outcomes.runPositivePower);
  const driveMultiplier = context.kind === 'scrimmage' && context.down === 3
    ? SIM_TUNING.outcomes.drive.thirdDownPositiveYardsMultiplier
    : 1;
  const shaped = shapeShortYardageRun(multiplied * driveMultiplier, fieldPosition, context);
  const adjusted = shaped > 0 ? shaped * ratingMult : shaped;
  return Math.min(roundYards(adjusted), 99);
};

const clamp = (value: number, minimum: number, maximum: number) =>
  Math.min(maximum, Math.max(minimum, value));

export const simPass = (
  concept: PassConcept,
  intent: DefensiveIntent,
  fieldPosition: number,
  context: SimOutcomeContext,
  offense: Team,
  defense: Team,
  game?: SimGame,
  random = Math.random,
): ScrimmageOutcome => {
  const randSack = random();
  const randCompletion = random();
  const randInterception = random();
  const exec = executionFactor(offense, defense, game);
  const profile = SIM_TUNING.concepts.pass[concept];
  const defenseProfile = defensiveProfile(intent, concept);
  const sackRate = clamp(
    SIM_TUNING.outcomes.baseSackRate
      * (1 - exec)
      * profile.sackMultiplier
      * defenseProfile.sackMultiplier,
    0.005,
    0.2,
  );
  const compRate = clamp(
    SIM_TUNING.outcomes.baseCompPercent
      * (1 + exec)
      * profile.completionMultiplier
      * defenseProfile.completionMultiplier,
    0.25,
    0.9,
  );
  const intRate = clamp(
    SIM_TUNING.outcomes.baseIntRate
      * (1 - exec)
      * profile.interceptionMultiplier
      * defenseProfile.interceptionMultiplier,
    0.005,
    0.12,
  );

  if (randSack < sackRate) return { outcome: 'sack', yards: sackYards(random) };
  if (randCompletion < compRate) {
    const yards = passYards(concept, intent, fieldPosition, context, offense, defense, game, random);
    if (yards + fieldPosition >= 100) {
      return { outcome: 'touchdown', yards: 100 - fieldPosition };
    }
    return { outcome: 'pass', yards };
  }
  if (randInterception < intRate) {
    if (context.kind === 'scrimmage') {
      return resolveInterception(context.playId, concept, fieldPosition);
    }
    return {
      outcome: 'interception',
      yards: 0,
      turnoverSpot: fieldPosition,
      return: null,
      touchback: false,
    };
  }
  return { outcome: 'incomplete pass', yards: 0 };
};

export const simRun = (
  concept: RunConcept,
  intent: DefensiveIntent,
  fieldPosition: number,
  context: SimOutcomeContext,
  offense: Team,
  defense: Team,
  game?: SimGame,
  random = Math.random,
): ScrimmageOutcome => {
  const randFumble = random();
  const sampleRunYards = (mean: number, stdDev: number) => gaussian(mean, stdDev, random);
  const exec = executionFactor(offense, defense, game);
  const profile = SIM_TUNING.concepts.run[concept];
  const defenseProfile = defensiveProfile(intent, concept);
  const lostFumbleRate = clamp(
    SIM_TUNING.outcomes.baseLostFumbleRate
      * (1 - exec)
      * profile.fumbleMultiplier
      * defenseProfile.fumbleMultiplier,
    0.003,
    0.08,
  );
  const lostFumble = randFumble < lostFumbleRate;
  if (context.kind === 'try') {
    if (lostFumble) return { outcome: 'fumble', yards: 0, turnoverSpot: fieldPosition };
  } else {
    // The tuned lost-fumble rate anchors the larger pool of loose balls.
    const looseBallRate = lostFumbleRate / (1 - SIM_TUNING.outcomes.offenseFumbleRecoveryProbability);
    if (randFumble < looseBallRate) {
      // A retained fumble uses the same rushing draw as a run that keeps possession.
      // A lost fumble samples its spot separately from the play outcome stream.
      const spotRandom = createSeededRandom(context.playId).fork('rushing-fumble-spot');
      const sampleYards = lostFumble ? spotRandom.normal : sampleRunYards;
      const run = runYards(concept, intent, fieldPosition, context, offense, defense, game, sampleYards);
      // The loose ball can interrupt the run before the runner reaches its sampled end.
      const minimumProgress = SIM_TUNING.outcomes.minimumFumbleRunProgress;
      const progress = minimumProgress + (1 - minimumProgress) * spotRandom.next();
      const yards = clamp(Math.round(run * progress), 1 - fieldPosition, 99 - fieldPosition);
      return lostFumble
        ? { outcome: 'fumble', yards, turnoverSpot: fieldPosition + yards }
        : { outcome: 'fumble recovered by offense', yards };
    }
  }
  const yards = runYards(concept, intent, fieldPosition, context, offense, defense, game, sampleRunYards);
  if (yards + fieldPosition >= 100) {
    return { outcome: 'touchdown', yards: 100 - fieldPosition };
  }
  return { outcome: 'run', yards };
};
