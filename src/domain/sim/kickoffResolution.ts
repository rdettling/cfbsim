import type { KickoffAttempt, PlayRecord } from '../../types/db';
import type {
  InteractiveDriveState,
  InteractiveStepInstruction,
  InteractiveStepResult,
  SimContext,
} from '../../types/sim';
import { createClockState, resolveRegulationTiming } from './clock';
import { resetSecondHalfTimeouts, timeoutsRemainingFor } from './clockManagement';
import { SIM_TUNING } from './config';
import { finishTouchdown } from './driveScoring';
import { resolveKickoffReturn, resolveOnsideKick } from './kickoffs';
import { emptyPlayParticipants, selectPlayParticipants, startingSpecialist } from './participants';
import { startingYardsLeft } from './plays';
import { returnScored } from './returns';
import { getOffenseLead } from './score';

const chooseKickoffAttempt = ({ game, defense: kickingTeam }: SimContext): KickoffAttempt => {
  const deficit = -getOffenseLead(game, kickingTeam);
  const secondsLeft = game.clockSecondsLeft;
  if (game.quarter !== 4 || deficit <= 0) return 'deep';

  const scoringDrives = Math.ceil(deficit / 8);
  const { scrimmage } = SIM_TUNING.clock.liveBallSeconds;
  const { runOrSack } = SIM_TUNING.clock.runoffSeconds;
  const liveBallSeconds = (scrimmage.min + scrimmage.max) / 2;
  const runoffSeconds = (runOrSack.min + runOrSack.max) / 2;
  const stoppages = timeoutsRemainingFor(game, kickingTeam.id)
    + Number(secondsLeft > SIM_TUNING.clock.firstDownStopSeconds);
  const runoffPlays = Math.max(0, 3 - stoppages);
  const { secondsPerScoringDrive, liveBallSeconds: onsideSeconds } = SIM_TUNING.kickoffs.onside;
  // Compare getting the next possession after a three-and-out or an onside recovery.
  // Future kickoffs can be reconsidered once the team has scored.
  const deepKickBudget = scoringDrives * secondsPerScoringDrive
    + 4 * liveBallSeconds + runoffPlays * runoffSeconds;
  const minimumTimeToComeBack = (scoringDrives - 1) * secondsPerScoringDrive + onsideSeconds.min;
  return secondsLeft > minimumTimeToComeBack && secondsLeft <= deepKickBudget ? 'onside' : 'deep';
};

export const resolveKickoffStep = (
  context: SimContext,
  state: InteractiveDriveState,
  instruction: InteractiveStepInstruction,
  playId: number,
): InteractiveStepResult => {
  const { game, starters, offense, defense } = context;
  if ((instruction.call !== 'auto' && instruction.call.kind !== 'kickoff')
    || context.overtimePossession !== null) {
    throw new Error(`Play ${playId} requires a regulation kickoff.`);
  }
  const attempt = instruction.call === 'auto' ? chooseKickoffAttempt(context) : instruction.call.attempt;
  const onside = attempt === 'onside' ? resolveOnsideKick(playId, 100 - state.fieldPosition) : null;
  const ballReturn = onside ? null : resolveKickoffReturn(playId);
  const touchdown = returnScored(ballReturn);
  const fieldPosition = onside ? 100 - onside.spotFromKickingGoal
    : ballReturn ? touchdown ? ballReturn.startFP : ballReturn.startFP + ballReturn.yards
      : SIM_TUNING.kickoffs.touchbackSpot;
  const result = onside
    ? onside.recoveredByKickingTeam ? 'onside kick recovered by kicking team' : 'onside kick recovered by receiving team'
    : touchdown ? 'touchdown' : ballReturn ? 'kickoff return' : 'touchback';
  const kicker = startingSpecialist(starters, defense.id, 'k');
  const kickerName = `${kicker.first} ${kicker.last}`;
  let text: string;
  if (onside) {
    const recoveringTeam = onside.recoveredByKickingTeam ? defense : offense;
    const spotTeam = fieldPosition > 50 ? defense : offense;
    const spot = fieldPosition === 50 ? '50-yard line'
      : `${spotTeam.abbreviation} ${Math.min(onside.spotFromKickingGoal, fieldPosition)}`;
    text = `${kickerName} attempted an onside kick. ${recoveringTeam.name} recovered at the ${spot}.`;
  } else if (ballReturn) {
    text = `${kickerName} kicked off. ${offense.name} returned it for ${ballReturn.yards} yards${touchdown ? ' and a touchdown' : ''}`;
  } else {
    text = `${kickerName} kicked off for a touchback`;
  }
  const clockResult = resolveRegulationTiming(playId, createClockState(game), {
    playType: 'kickoff',
    result,
    isFirstDown: false,
    possessionEnds: true,
    tempo: 'normal',
    clockAction: null,
    timeoutRequest: null,
  });
  const play: PlayRecord = {
    id: playId,
    gameId: game.id,
    driveId: state.drive.id,
    offenseId: offense.id,
    defenseId: defense.id,
    startingFP: fieldPosition,
    down: 1,
    yardsLeft: startingYardsLeft(fieldPosition),
    playType: 'kickoff',
    yardsGained: 0,
    puntYards: null,
    return: ballReturn,
    result,
    text,
    header: onside ? 'Onside Kick' : 'Kickoff',
    scoreA: game.scoreA,
    scoreB: game.scoreB,
    call: { kind: 'kickoff', attempt },
    participants: emptyPlayParticipants(),
    timing: clockResult.timing,
  };
  play.participants = selectPlayParticipants(play, starters, offense, defense);
  state.drive.startingFP = fieldPosition;
  game.quarter = clockResult.clock.quarter;
  game.clockSecondsLeft = clockResult.clock.secondsLeft;
  game.clockRunning = clockResult.clock.clockRunning;
  if (clockResult.halfEnded) resetSecondHalfTimeouts(game);
  if (touchdown) return finishTouchdown(context, state, play);
  if (onside?.recoveredByKickingTeam) {
    state.drive.result = 'onside kick recovered by kicking team';
    return { state, play, driveComplete: true, nextFieldPosition: onside.spotFromKickingGoal };
  }
  if (clockResult.halfEnded || clockResult.gameEnded) {
    state.drive.result = clockResult.halfEnded ? 'end of half' : 'end of game';
    return { state, play, driveComplete: true, nextFieldPosition: null };
  }
  return {
    state: { ...state, phase: 'scrimmage', fieldPosition, yardsLeft: play.yardsLeft },
    play,
    driveComplete: false,
    nextFieldPosition: null,
  };
};
