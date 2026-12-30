import type { ClockManagementAction, ClockTempo, PlayCall, PlayRecord } from '../../types/db';
import type {
  InteractiveDriveState,
  InteractiveStepInstruction,
  InteractiveStepResult,
  ScrimmageOutcome,
  SimContext,
} from '../../types/sim';
import {
  chargeTimeout,
  chooseAutomaticOffenseTimeoutRequest,
  chooseAutomaticTempo,
  resolveTempo,
  resolveTimeoutRequest,
  resetSecondHalfTimeouts,
} from './clockManagement';
import type { TimeoutRequest } from './clock';
import {
  resolveOvertimeTiming,
  resolveRegulationTiming,
  sampleGameRunoffMultiplier,
} from './clock';
import {
  chooseOffensiveCall,
  isOffensiveConcept,
  isPassConcept,
  isRunConcept,
  playTypeForCall,
  validatePlayCall,
} from './concepts';
import { SIM_TUNING } from './config';
import {
  TRY_FIELD_POSITION,
  TRY_YARDS,
  buildTryTimingFromTouchdown,
  tryRequiredAfterTouchdown,
} from './conversions';
import { chooseDefensiveIntent, isDefensiveIntent } from './defensiveIntents';
import { addOffensePoints, updateDriveScoreAfter } from './driveScoring';
import { fieldGoal } from './fieldGoals';
import { kickoffStartFieldPosition } from './kickoffs';
import { simPass, simRun } from './outcomes';
import { emptyPlayParticipants, selectPlayParticipants, startingSpecialist } from './participants';
import { formatInterceptionText, formatPlayText, formatPuntText, setPlayHeader, startingYardsLeft } from './plays';
import { resolvePunt } from './punts';
import {
  buildAutomaticOffenseSituation,
  chooseAutomaticOffensePlan,
  choosePlayType,
} from './playcalling';

type EffectiveOffensePlan = {
  call: PlayCall;
  tempo: ClockTempo;
  timeoutRequest: TimeoutRequest | null;
  intentAfterPlay: InteractiveDriveState['automaticOffenseIntent'];
};

const resolveEffectiveOffensePlan = (
  situation: ReturnType<typeof buildAutomaticOffenseSituation>,
  instruction: InteractiveStepInstruction,
  playId: number,
): EffectiveOffensePlan => {
  const automaticPlan = chooseAutomaticOffensePlan(
    situation,
    instruction.timeoutAfter.offense,
  );
  const automaticAction = automaticPlan.action;
  const automaticOffense = () => {
    if (automaticAction.kind === 'scrimmage' && automaticAction.offense !== 'auto') {
      return automaticAction.offense;
    }
    const playType = choosePlayType(
      situation.down,
      situation.yardsLeft,
      situation.offenseLead,
      situation.clock,
    );
    return chooseOffensiveCall(playType, situation);
  };
  const decision = instruction.call;
  const usesAutomaticOffensePlan = decision === 'auto' || decision.kind === 'defense';

  let call: PlayCall;
  if (decision === 'auto') {
    call = automaticAction.kind === 'scrimmage'
      ? {
          kind: 'scrimmage',
          offense: automaticOffense(),
          defense: chooseDefensiveIntent(playId, situation),
        }
      : automaticAction;
  } else if (decision.kind === 'special_teams' || decision.kind === 'clock_management') {
    call = decision;
  } else {
    if (decision.kind === 'defense' && automaticAction.kind === 'special_teams') {
      throw new Error(`Play ${playId} cannot apply defensive intent to special teams.`);
    }
    if (decision.kind === 'defense' && automaticAction.kind === 'clock_management') {
      throw new Error(`Play ${playId} cannot apply defensive intent to clock management.`);
    }
    call = {
      kind: 'scrimmage',
      offense: decision.kind === 'offense' ? decision.concept : automaticOffense(),
      defense: decision.kind === 'defense'
        ? decision.intent
        : chooseDefensiveIntent(playId, situation),
    };
  }

  const clockAction = call.kind === 'clock_management' ? call.action : null;
  const automaticTempo = usesAutomaticOffensePlan
    ? automaticPlan.tempo
    : chooseAutomaticTempo(situation.offenseLead, situation.clock);
  const tempo = call.kind === 'special_teams'
    ? 'normal'
    : resolveTempo(instruction.tempo, automaticTempo, clockAction);
  const automaticTimeoutRequest = usesAutomaticOffensePlan
    ? automaticPlan.offenseTimeoutRequest
    : chooseAutomaticOffenseTimeoutRequest(situation);

  return {
    call,
    tempo,
    timeoutRequest: situation.overtimePossession === null
      ? resolveTimeoutRequest(
          instruction.timeoutAfter,
          situation,
          automaticTimeoutRequest,
        )
      : null,
    intentAfterPlay: usesAutomaticOffensePlan
      ? automaticPlan.intentAfterPlay
      : 'standard',
  };
};

export const resolveRegulationStep = (
  context: SimContext,
  state: InteractiveDriveState,
  instruction: InteractiveStepInstruction,
  playId: number,
): InteractiveStepResult => {
  const { game, starters, offense, defense, overtimePossession } = context;
  const isOvertime = overtimePossession !== null;
  const automaticSituation = buildAutomaticOffenseSituation(context, state);
  const { clock: clockState, down, yardsLeft, fieldPosition, kickerRating } = automaticSituation;
  const decision = instruction.call;
  const validInstruction = (
    decision === 'auto'
    || (decision.kind === 'offense' && isOffensiveConcept(decision.concept))
    || (decision.kind === 'defense' && isDefensiveIntent(decision.intent))
    || (decision.kind === 'clock_management'
      && (decision.action === 'spike' || decision.action === 'kneel'))
    || (decision.kind === 'special_teams'
      && (decision.concept === 'punt' || decision.concept === 'field_goal'))
  );
  if (!validInstruction) {
    throw new Error(`Play ${playId} has an invalid interactive instruction.`);
  }

  if (isOvertime && (
    (decision !== 'auto' && decision.kind === 'clock_management')
    || instruction.tempo !== 'auto'
    || instruction.timeoutAfter.offense === 'use'
    || instruction.timeoutAfter.defense === 'use'
  )) throw new Error(`Play ${playId} cannot apply clock management in overtime.`);

  const effectivePlan = resolveEffectiveOffensePlan(automaticSituation, instruction, playId);
  const pickCall = effectivePlan.call;
  const callErrors = validatePlayCall(pickCall, down);
  if (callErrors.length) {
    throw new Error(`Play ${playId} has an invalid call: ${callErrors.join(', ')}.`);
  }
  if (pickCall.kind === 'clock_management') {
    if (isOvertime) throw new Error(`Play ${playId} cannot manage an overtime clock.`);
    if (pickCall.action === 'spike' && (
      !clockState.clockRunning
      || clockState.secondsLeft < SIM_TUNING.clock.management.minimumSpikeSeconds
      || down > 3
    )) throw new Error(`Play ${playId} cannot spike in the current clock state.`);
  }
  const playType = playTypeForCall(pickCall);
  const clockAction = pickCall.kind === 'clock_management' ? pickCall.action : null;
  const {
    tempo,
    timeoutRequest: requestedTimeoutAfter,
    intentAfterPlay,
  } = effectivePlan;
  const play: PlayRecord = {
    id: playId,
    gameId: game.id,
    driveId: state.drive.id,
    offenseId: offense.id,
    defenseId: defense.id,
    startingFP: fieldPosition,
    down,
    yardsLeft,
    playType,
    yardsGained: 0,
    result: '',
    text: '',
    header: '',
    scoreA: game.scoreA,
    scoreB: game.scoreB,
    call: pickCall,
    participants: emptyPlayParticipants(),
    timing: {
      kind: 'regulation',
      start: {
        quarter: clockState.quarter as 1 | 2 | 3 | 4,
        secondsLeft: clockState.secondsLeft,
        running: clockState.clockRunning,
      },
      end: {
        quarter: clockState.quarter as 1 | 2 | 3 | 4,
        secondsLeft: clockState.secondsLeft,
        running: clockState.clockRunning,
      },
      elapsedSeconds: 0,
      outOfBounds: false,
      tempo,
      eventAfter: null,
      chargedTimeoutAfter: null,
    },
  };

  const applyTiming = (isFirstDown: boolean, possessionEnds: boolean) => {
    if (isOvertime) {
      play.timing = resolveOvertimeTiming(
        play.id,
        Math.max(1, game.overtime),
        play.playType,
        play.result,
      );
      return { halfEnded: false, gameEnded: false };
    }
    const result = resolveRegulationTiming(play.id, clockState, {
      playType: play.playType,
      result: play.result,
      isFirstDown,
      possessionEnds,
      tempo,
      clockAction,
      timeoutRequest: requestedTimeoutAfter,
    }, sampleGameRunoffMultiplier(game));
    play.timing = result.timing;
    if (result.timing.chargedTimeoutAfter) {
      const team = result.timing.chargedTimeoutAfter === 'offense' ? offense : defense;
      chargeTimeout(game, team.id);
    }
    game.quarter = result.clock.quarter;
    game.clockSecondsLeft = result.clock.secondsLeft;
    game.clockRunning = result.clock.clockRunning;
    if (result.halfEnded) resetSecondHalfTimeouts(game);
    return result;
  };

  state.automaticOffenseIntent = 'standard';
  setPlayHeader(play, offense, defense);

  if (pickCall.kind === 'special_teams') {
    if (pickCall.concept === 'field_goal') {
      play.yardsGained = 0;
      if (fieldGoal(fieldPosition, kickerRating)) {
        play.result = 'made field goal';
        state.drive.result = 'made field goal';
        state.drive.points = 3;
        updateDriveScoreAfter(game, state.drive, offense);
      } else {
        play.result = 'missed field goal';
        state.drive.result = 'missed field goal';
      }
      applyTiming(false, true);
      play.participants = selectPlayParticipants(play, starters, offense, defense);
      formatPlayText(play, starters);
      if (state.drive.result === 'made field goal') {
        game.scoreA = state.drive.scoreAAfter;
        game.scoreB = state.drive.scoreBAfter;
      }
      return {
        state,
        play,
        driveComplete: true,
        nextFieldPosition: state.drive.result === 'made field goal'
          ? kickoffStartFieldPosition()
          : 100 - fieldPosition,
      };
    }

    play.result = 'punt';
    play.yardsGained = 0;
    state.drive.result = 'punt';
    state.drive.points = 0;
    applyTiming(false, true);
    play.participants = selectPlayParticipants(play, starters, offense, defense);
    const punter = startingSpecialist(starters, offense.id, 'p');
    const punt = resolvePunt(play.id, fieldPosition, punter.rating);
    formatPuntText(play, starters, punt);
    return {
      state,
      play,
      driveComplete: true,
      nextFieldPosition: punt.nextFieldPosition,
    };
  }

  let result: ScrimmageOutcome | { outcome: ClockManagementAction; yards: number };
  if (down < 1 || down > 4) throw new Error(`Play ${playId} has an impossible down.`);
  const outcomeContext = {
    kind: 'scrimmage' as const,
    playId,
    down: down as 1 | 2 | 3 | 4,
  };
  if (pickCall.kind === 'clock_management') {
    result = {
      outcome: pickCall.action,
      yards: pickCall.action === 'kneel' ? -1 : 0,
    };
  } else if (pickCall.kind === 'scrimmage' && isRunConcept(pickCall.offense)) {
    result = simRun(
      pickCall.offense,
      pickCall.defense,
      fieldPosition,
      outcomeContext,
      offense,
      defense,
      game,
    );
  } else if (pickCall.kind === 'scrimmage' && isPassConcept(pickCall.offense)) {
    result = simPass(
      pickCall.offense,
      pickCall.defense,
      fieldPosition,
      outcomeContext,
      offense,
      defense,
      game,
    );
  } else {
    throw new Error(`Play ${playId} has an unsupported concept.`);
  }

  play.yardsGained = result.yards;
  play.result = result.outcome;

  const endOfPlayFieldPosition = fieldPosition + result.yards;
  let nextYardsLeft = yardsLeft - result.yards;
  const turnover = 'turnoverSpot' in result ? result : null;

  const achievedFirstDown = nextYardsLeft <= 0 && result.outcome !== 'touchdown' && !turnover;
  const possessionEnds = result.outcome === 'touchdown' || turnover !== null
    || endOfPlayFieldPosition < 1
    || (down === 4 && nextYardsLeft > 0);
  const clockResult = applyTiming(achievedFirstDown, possessionEnds);

  play.participants = selectPlayParticipants(play, starters, offense, defense);
  if (result.outcome === 'interception') {
    formatInterceptionText(play, starters, result);
  } else {
    formatPlayText(play, starters);
  }

  if (result.outcome === 'touchdown') {
    state.drive.result = 'touchdown';
    addOffensePoints(game, state.drive, offense, 6);
    const needsTry = tryRequiredAfterTouchdown({
      game,
      offense,
      overtimePossession,
    });
    if (needsTry) {
      if (play.timing.kind === 'try') {
        throw new Error(`Play ${playId} produced invalid touchdown timing.`);
      }
      state.phase = 'try';
      state.tryOrigin = 'touchdown';
      state.tryTiming = buildTryTimingFromTouchdown(play.timing);
      state.fieldPosition = TRY_FIELD_POSITION;
      state.down = 1;
      state.yardsLeft = TRY_YARDS;
      return {
        state,
        play,
        driveComplete: false,
        nextFieldPosition: null,
      };
    }
    return {
      state,
      play,
      driveComplete: true,
      nextFieldPosition: kickoffStartFieldPosition(),
    };
  }
  if (turnover) {
    state.drive.result = turnover.outcome;
    return {
      state,
      play,
      driveComplete: true,
      nextFieldPosition: 100 - turnover.turnoverSpot,
    };
  }
  if (endOfPlayFieldPosition < 1) {
    state.drive.result = 'safety';
    state.drive.points = 0;
    updateDriveScoreAfter(game, state.drive, offense);
    game.scoreA = state.drive.scoreAAfter;
    game.scoreB = state.drive.scoreBAfter;
    return {
      state,
      play,
      driveComplete: true,
      nextFieldPosition: kickoffStartFieldPosition(),
    };
  }
  if (down === 4 && nextYardsLeft > 0) {
    state.drive.result = 'turnover on downs';
    return {
      state,
      play,
      driveComplete: true,
      nextFieldPosition: 100 - endOfPlayFieldPosition,
    };
  }

  if (clockResult.halfEnded) {
    state.drive.result = 'end of half';
    return {
      state,
      play,
      driveComplete: true,
      nextFieldPosition: kickoffStartFieldPosition(),
    };
  }
  if (clockResult.gameEnded) {
    state.drive.result = 'end of game';
    return {
      state,
      play,
      driveComplete: true,
      nextFieldPosition: kickoffStartFieldPosition(),
    };
  }

  let nextDown = down + 1;
  if (nextYardsLeft <= 0) {
    nextDown = 1;
    nextYardsLeft = startingYardsLeft(endOfPlayFieldPosition);
  }

  return {
    state: {
      ...state,
      automaticOffenseIntent: intentAfterPlay,
      fieldPosition: endOfPlayFieldPosition,
      down: nextDown,
      yardsLeft: nextYardsLeft,
    },
    play,
    driveComplete: false,
    nextFieldPosition: null,
  };
};
