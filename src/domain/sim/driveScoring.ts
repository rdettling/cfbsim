import type { DriveRecord, PlayRecord } from '../../types/db';
import type { Team } from '../../types/domain';
import type { InteractiveDriveState, InteractiveStepResult, SimContext, SimGame } from '../../types/sim';
import {
  TRY_FIELD_POSITION,
  TRY_YARDS,
  buildTryTimingFromTouchdown,
  tryRequiredAfterTouchdown,
  twoPointSucceeded,
} from './conversions';
import { isDefensiveReturnTouchdown, isDefensiveReturnTry } from './returns';

export const pointsForPlayResult = (result: string) => {
  if (result === 'touchdown') return 6;
  if (result === 'made field goal') return 3;
  if (result === 'made extra point') return 1;
  return twoPointSucceeded(result) ? 2 : 0;
};

export const scoredOnPlay = (
  driveResult: DriveRecord['result'],
  play: Pick<PlayRecord, 'call' | 'result' | 'return'>,
) => {
  if (isDefensiveReturnTouchdown(play)) return { points: 6, defense: true };
  return { points: pointsForPlayResult(play.result), defense: isDefensiveReturnTry(driveResult, play.call) };
};

export const updateDriveScoreAfter = (
  game: SimGame,
  drive: DriveRecord,
  offense: Team,
) => {
  if (drive.result !== 'safety') {
    if (offense.id === game.teamA.id) drive.scoreAAfter += drive.points;
    else drive.scoreBAfter += drive.points;
  } else if (offense.id === game.teamA.id) {
    drive.scoreBAfter += 2;
  } else {
    drive.scoreAAfter += 2;
  }
};

export const addDrivePoints = (
  game: SimGame,
  drive: DriveRecord,
  team: Team,
  points: number,
) => {
  if (team.id === drive.offenseId) drive.points += points;
  if (team.id === game.teamA.id) game.scoreA += points;
  else game.scoreB += points;
  drive.scoreAAfter = game.scoreA;
  drive.scoreBAfter = game.scoreB;
};

export const finishTouchdown = (
  { game, offense, defense, overtimePossession }: SimContext,
  state: InteractiveDriveState,
  play: PlayRecord,
  defensive = false,
): InteractiveStepResult => {
  const scoringTeam = defensive ? defense : offense;
  state.drive.result = defensive ? 'defensive return touchdown' : 'touchdown';
  addDrivePoints(game, state.drive, scoringTeam, 6);
  if ((!defensive || overtimePossession === null) && tryRequiredAfterTouchdown({
    game,
    offense: scoringTeam,
    overtimePossession,
  })) {
    if (play.timing.kind === 'try') {
      throw new Error(`Play ${play.id} produced invalid touchdown timing.`);
    }
    state.phase = 'try';
    state.tryOrigin = 'touchdown';
    state.tryTiming = buildTryTimingFromTouchdown(play.timing);
    state.fieldPosition = TRY_FIELD_POSITION;
    state.down = 1;
    state.yardsLeft = TRY_YARDS;
    return { state, play, driveComplete: false, nextFieldPosition: null };
  }
  return { state, play, driveComplete: true, nextFieldPosition: null };
};
