import type { DriveRecord } from '../../types/db';
import type {
  InteractiveDriveState,
  InteractiveStepInstruction,
  InteractiveStepResult,
  SimContext,
} from '../../types/sim';
import { isInteractiveStepInstruction } from './clockManagement';
import {
  TRY_FIELD_POSITION,
  TRY_YARDS,
  buildTryTiming,
} from './conversions';
import { resolveRegulationStep } from './regulationResolution';
import { nextPlayId, startingYardsLeft } from './plays';
import { resolveTryStep } from './tryResolution';
import { resolveKickoffStep } from './kickoffResolution';
import { kickoffYardLine } from './kickoffs';

export const MAX_PLAYS_PER_DRIVE = 200;

export const startInteractiveDrive = (
  context: SimContext,
  fieldPosition: number,
  driveNum: number,
): InteractiveDriveState => {
  const { game, offense, defense } = context;
  const driveId = game.id * 1000 + driveNum;
  const drive: DriveRecord = {
    id: driveId,
    gameId: game.id,
    driveNum,
    offenseId: offense.id,
    defenseId: defense.id,
    startingFP: fieldPosition,
    result: '',
    points: 0,
    scoreAAfter: game.scoreA,
    scoreBAfter: game.scoreB,
  };

  return {
    drive,
    phase: 'scrimmage',
    tryOrigin: null,
    tryTiming: null,
    automaticOffenseIntent: 'standard',
    fieldPosition,
    down: 1,
    yardsLeft: startingYardsLeft(fieldPosition),
    playCount: 0,
  };
};

export const startOvertimeShootoutDrive = (
  context: SimContext,
  driveNum: number,
): InteractiveDriveState => {
  const state = startInteractiveDrive(context, TRY_FIELD_POSITION, driveNum);
  state.phase = 'try';
  state.tryOrigin = 'overtime_shootout';
  state.tryTiming = buildTryTiming(context.game);
  state.fieldPosition = TRY_FIELD_POSITION;
  state.down = 1;
  state.yardsLeft = TRY_YARDS;
  return state;
};

export const startKickoffDrive = (
  context: SimContext,
  driveNum: number,
  afterSafety = false,
): InteractiveDriveState => ({
  ...startInteractiveDrive(context, 100 - kickoffYardLine(afterSafety), driveNum),
  phase: 'kickoff',
});

export const stepInteractiveDrive = (
  context: SimContext,
  state: InteractiveDriveState,
  instruction: InteractiveStepInstruction,
): InteractiveStepResult => {
  if (state.playCount >= MAX_PLAYS_PER_DRIVE) {
    throw new Error('The drive exceeded the simulation safety limit.');
  }
  const playId = nextPlayId(state);
  if (!isInteractiveStepInstruction(instruction)) {
    throw new Error(`Play ${playId} has an invalid interactive instruction.`);
  }
  const result = state.phase === 'kickoff'
    ? resolveKickoffStep(context, state, instruction, playId)
    : state.phase === 'try'
      ? resolveTryStep(context, state, instruction, playId)
      : resolveRegulationStep(context, state, instruction, playId);
  result.state.playCount += 1;
  return result;
};
