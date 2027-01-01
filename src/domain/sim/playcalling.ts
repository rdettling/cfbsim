import type { ClockTempo, OffensiveConcept, PlayCall } from '../../types/db';
import { createSeededRandom } from '../utils/random';
import type {
  ClockState,
  InteractiveDriveState,
  PlaySituation,
  SimContext,
  TimeoutInstruction,
} from '../../types/sim';
import {
  createClockState,
  maximumNormalRunningScrimmageSeconds,
  totalSecondsLeft,
} from './clock';
import type { OffenseTimeoutRequest } from './clock';
import type { ManagementSituation } from './clockManagement';
import {
  chooseAutomaticClockAction,
  chooseAutomaticOffenseTimeoutRequest,
  chooseAutomaticTempo,
  timeoutsRemainingFor,
} from './clockManagement';
import { SIM_TUNING } from './config';
import { isRunConcept } from './concepts';
import { chooseDefensiveIntent } from './defensiveIntents';
import { fieldGoalDistance, fieldGoalInRange, fieldGoalProbability } from './fieldGoals';
import { simPass, simRun, type SimOutcomeContext } from './outcomes';
import { startingSpecialist } from './participants';
import { nextPlayId, startingYardsLeft } from './plays';
import { getOffenseLead } from './score';

const SECONDS_PER_DRIVE = 180;

export type AutomaticOffenseSituation = ManagementSituation & Pick<
  PlaySituation,
  'yardsLeft' | 'fieldPosition'
> & {
  overtimePossession: SimContext['overtimePossession'];
  kickerRating: number;
  automaticOffenseIntent: InteractiveDriveState['automaticOffenseIntent'];
  playId: number;
};

export const buildAutomaticOffenseSituation = (
  { game, offense, defense, starters, overtimePossession }: SimContext,
  state: InteractiveDriveState,
): AutomaticOffenseSituation => {
  const { down, yardsLeft, fieldPosition, automaticOffenseIntent } = state;
  return {
    game,
    offense,
    defense,
    offenseLead: getOffenseLead(game, offense),
    down,
    yardsLeft: down === 1 ? startingYardsLeft(fieldPosition) : yardsLeft,
    fieldPosition,
    overtimePossession,
    kickerRating: startingSpecialist(starters, offense.id, 'k').rating,
    clock: createClockState(game),
    automaticOffenseIntent,
    playId: nextPlayId(state),
  };
};

type AutomaticOffenseAction =
  | { kind: 'scrimmage'; offense: OffensiveConcept | 'auto' }
  | Extract<PlayCall, { kind: 'special_teams' | 'clock_management' }>;

type AutomaticOffensePlan = {
  action: AutomaticOffenseAction;
  tempo: ClockTempo;
  offenseTimeoutRequest: OffenseTimeoutRequest | null;
  intentAfterPlay: InteractiveDriveState['automaticOffenseIntent'];
};

export const pointsNeeded = (lead: number, timeLeftSeconds: number) => {
  if (lead >= 0) return 0;
  const drivesLeft = Math.max(1, Math.round(timeLeftSeconds / SECONDS_PER_DRIVE));
  const deficit = Math.abs(lead);
  const possibleScores = [3, 6, 7, 8];
  const maxScore = Math.max(...possibleScores);
  if (deficit <= (drivesLeft - 1) * maxScore) return 0;
  if (drivesLeft === 1) {
    for (const points of possibleScores) {
      if (points >= deficit) return points;
    }
  }
  for (const points of possibleScores) {
    if (deficit - points <= (drivesLeft - 1) * maxScore) return points;
  }
  return 9;
};

export const choosePlayType = (
  down: number,
  yardsLeft: number,
  lead: number,
  clock: ClockState
) => {
  let passWeight = SIM_TUNING.playcalling.passWeightBase;
  if (down >= 3) {
    const downType = down === 3 ? 'thirdDown' : 'fourthDown';
    const { midpointYards, transitionYards, maxWeight } = SIM_TUNING.playcalling.lateDownPass[downType];
    passWeight = maxWeight / (1 + Math.exp((midpointYards - yardsLeft) / transitionYards));
  } else if (yardsLeft <= 3) {
    passWeight += SIM_TUNING.playcalling.passWeightShortYards;
  }
  if (clock.quarter === 4 && clock.secondsLeft <= 300 && lead < 0) {
    passWeight += SIM_TUNING.playcalling.passWeightLateTrailing;
  }
  if (clock.quarter === 4 && clock.secondsLeft <= 300 && lead > 0) {
    passWeight += SIM_TUNING.playcalling.passWeightLateLeading;
  }
  passWeight = Math.max(
    SIM_TUNING.playcalling.passWeightMin,
    Math.min(SIM_TUNING.playcalling.passWeightMax, passWeight)
  );
  return Math.random() < passWeight ? 'pass' : 'run';
};

const prefersFourthDownKick = (situation: AutomaticOffenseSituation, fieldGoalChance: number) => {
  const { playId, yardsLeft, offenseLead, clock } = situation;
  const tuning = SIM_TUNING.playcalling.fourthDown;
  const drivesLeft = 1 + totalSecondsLeft(clock) / SECONDS_PER_DRIVE;
  const deficitPerDrive = Math.max(0, -offenseLead) / drivesLeft;
  const midpoint = tuning.kickMidpointYards
    + tuning.yardsPerMissProbability * (1 - fieldGoalChance)
    + tuning.yardsPerDeficitPerDrive * deficitPerDrive;
  const kickWeight = 1 / (1 + Math.exp((midpoint - yardsLeft) / tuning.kickTransitionYards));
  // The preview and snap resolution use the same draw without consuming gameplay randomness.
  return createSeededRandom(playId).fork('fourth-down-kick').next() < kickWeight;
};

const baseFourthDownDecision = (
  situation: AutomaticOffenseSituation,
  fieldGoalChance: number,
  inFieldGoalRange: boolean,
) => {
  const { fieldPosition, yardsLeft } = situation;
  const tuning = SIM_TUNING.playcalling.fourthDown;
  if (fieldPosition <= tuning.puntTerritoryMaxFieldPosition) return 'punt';
  if (fieldPosition <= tuning.midfieldMaxFieldPosition) {
    return yardsLeft <= tuning.midfieldGoMaxYards ? 'go' : 'punt';
  }
  if (!inFieldGoalRange) return yardsLeft <= tuning.opponentTerritoryGoMaxYards ? 'go' : 'punt';
  return prefersFourthDownKick(situation, fieldGoalChance) ? 'field_goal' : 'go';
};

const fieldGoalChangesFinalOutcome = (offenseLead: number) =>
  offenseLead <= 0 && offenseLead + 3 >= 0;

const standardPlan = (
  situation: AutomaticOffenseSituation,
  action: AutomaticOffenseAction,
): AutomaticOffensePlan => ({
  action,
  tempo: chooseAutomaticTempo(situation.offenseLead, situation.clock),
  offenseTimeoutRequest: chooseAutomaticOffenseTimeoutRequest(situation),
  intentAfterPlay: 'standard',
});

const FINAL_SNAP_CONCEPTS = ['deep_pass', 'intermediate_pass', 'quick_pass', 'inside_run'] as const;
const FINAL_SNAP_SAMPLES = 128;
const TIED_GAME_WIN_CHANCE = 0.5;

const chooseFinalSnap = (
  situation: AutomaticOffenseSituation,
  kickProbability: number,
): AutomaticOffenseAction => {
  const { fieldPosition, down, yardsLeft, offenseLead, offense, defense, game } = situation;
  let bestConcept: typeof FINAL_SNAP_CONCEPTS[number] = 'deep_pass';
  let bestTouchdowns = -1;

  for (const concept of FINAL_SNAP_CONCEPTS) {
    let touchdowns = 0;
    for (let sample = 0; sample < FINAL_SNAP_SAMPLES; sample++) {
      // Each call faces the same sampled defenses and starts from the same independent draws.
      const random = createSeededRandom(sample).fork('final-snap');
      const context: SimOutcomeContext = { kind: 'scrimmage', playId: sample, down: down as 1 | 2 | 3 | 4, yardsLeft };
      const intent = chooseDefensiveIntent(sample, situation);
      const result = isRunConcept(concept)
        ? simRun(concept, intent, fieldPosition, context, offense, defense, game, random.next)
        : simPass(concept, intent, fieldPosition, context, offense, defense, game, random.next);
      if (result.outcome === 'touchdown') touchdowns++;
    }
    if (touchdowns > bestTouchdowns) {
      bestTouchdowns = touchdowns;
      bestConcept = concept;
    }
  }

  const kickWinChance = kickProbability * (offenseLead === -3 ? TIED_GAME_WIN_CHANCE : 1);
  if (kickWinChance > 0 && kickWinChance >= bestTouchdowns / FINAL_SNAP_SAMPLES) {
    return { kind: 'special_teams', concept: 'field_goal' };
  }
  return { kind: 'scrimmage', offense: bestConcept };
};

export const chooseAutomaticOffensePlan = (
  situation: AutomaticOffenseSituation,
  offenseTimeoutInstruction: TimeoutInstruction,
): AutomaticOffensePlan => {
  const {
    overtimePossession,
    clock,
    offenseLead,
    fieldPosition,
    down,
    offense,
    game,
    kickerRating,
    automaticOffenseIntent,
  } = situation;
  const fieldGoalChance = fieldGoalProbability(fieldGoalDistance(fieldPosition), kickerRating);
  const inFieldGoalRange = fieldGoalInRange(fieldGoalChance);
  if (overtimePossession !== null) {
    // The reply can end the game or force another round with a field goal.
    const kickOnFourthDown = down === 4 && inFieldGoalRange
      && (overtimePossession === 0
        ? prefersFourthDownKick(situation, fieldGoalChance)
        : offenseLead >= -3);
    return {
      action: kickOnFourthDown
        ? { kind: 'special_teams', concept: 'field_goal' }
        : { kind: 'scrimmage', offense: 'auto' },
      tempo: 'normal',
      offenseTimeoutRequest: null,
      intentAfterPlay: 'standard',
    };
  }

  const changesFinalOutcome = fieldGoalChangesFinalOutcome(offenseLead);
  const kickProbability = changesFinalOutcome ? fieldGoalChance : 0;
  const isFinalSnap = clock.quarter === 4 && clock.secondsLeft > 0
    && clock.secondsLeft <= SIM_TUNING.clock.liveBallSeconds.scrimmage.min;
  const canStillTieOrWin = offenseLead >= -8
    && (offenseLead < 0 || (offenseLead === 0 && kickProbability > 0));
  if (isFinalSnap && canStillTieOrWin) {
    return {
      ...standardPlan(situation, chooseFinalSnap(situation, kickProbability)),
      offenseTimeoutRequest: null,
    };
  }

  if (
    automaticOffenseIntent === 'field_goal_kick_next'
    && kickProbability > 0
  ) {
    return standardPlan(situation, { kind: 'special_teams', concept: 'field_goal' });
  }

  const closeoutOpportunity = (
    clock.quarter === 4
    && clock.secondsLeft > 0
    && clock.secondsLeft <= maximumNormalRunningScrimmageSeconds()
    && inFieldGoalRange
    && changesFinalOutcome
  );
  if (closeoutOpportunity) {
    const targetSeconds = SIM_TUNING.clock.management.fieldGoalCloseoutTargetSeconds;
    const enoughTimeForSetup = clock.secondsLeft
      > targetSeconds + SIM_TUNING.clock.liveBallSeconds.scrimmage.max;
    const canUseTimeout = offenseTimeoutInstruction !== 'hold'
      && timeoutsRemainingFor(game, offense.id) > 0;
    if (down === 4 || !enoughTimeForSetup || !canUseTimeout) {
      return standardPlan(situation, { kind: 'special_teams', concept: 'field_goal' });
    }
    return {
      action: { kind: 'scrimmage', offense: 'inside_run' },
      tempo: 'normal',
      offenseTimeoutRequest: offenseTimeoutInstruction === 'auto'
        ? { side: 'offense', timing: 'drain_to', targetSeconds }
        : { side: 'offense', timing: 'immediate' },
      intentAfterPlay: 'field_goal_kick_next',
    };
  }

  const clockAction = chooseAutomaticClockAction(situation);
  if (clockAction) {
    return standardPlan(situation, { kind: 'clock_management', action: clockAction });
  }

  if (down !== 4) return standardPlan(situation, { kind: 'scrimmage', offense: 'auto' });

  const needed = pointsNeeded(offenseLead, totalSecondsLeft(clock));
  if (inFieldGoalRange && needed === 3) {
    return standardPlan(situation, { kind: 'special_teams', concept: 'field_goal' });
  }

  const decision = baseFourthDownDecision(situation, fieldGoalChance, inFieldGoalRange);
  if (needed > 0 && (decision === 'punt' || (decision === 'field_goal' && needed > 3))) {
    return standardPlan(situation, { kind: 'scrimmage', offense: 'auto' });
  }
  if (decision === 'punt' || decision === 'field_goal') {
    return standardPlan(situation, { kind: 'special_teams', concept: decision });
  }
  return standardPlan(situation, { kind: 'scrimmage', offense: 'auto' });
};
