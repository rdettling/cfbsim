import { SECONDS_PER_QUARTER } from '../../domain/sim/clock';
import { canShowKneel, canShowSpike } from '../../domain/sim/clockManagement';
import { kickoffStartFieldPosition } from '../../domain/sim/kickoffs';
import { getOffenseLead } from '../../domain/sim/score';
import { buildNextHeader } from '../../domain/sim/ui';
import type { Team } from '../../types/domain';
import type { Drive } from '../../types/game';
import type { InteractiveDriveState, SimGame } from '../../types/sim';
import type { GameSimSituation, GameSimUserSide, SimulationPhase } from './gameSimTypes';

type GameSimViewContext = {
  simGame: SimGame;
  userTeamId: number | null;
  inOvertime: boolean;
  currentDriveState: InteractiveDriveState | null;
  currentOffense: Team | null;
  currentDefense: Team | null;
};

type GameSimViewModelInput = {
  phase: SimulationPhase;
  lastDrive: Drive | null;
  context: GameSimViewContext | null;
};

type FieldSituation = GameSimSituation & {
  label: string;
  driveNum: number | null;
  previousPlayYards: number;
  lastPlayText: string;
};

export const buildGameSimViewModel = ({
  phase,
  lastDrive,
  context,
}: GameSimViewModelInput) => {
  const lastPlay = lastDrive?.plays[lastDrive.plays.length - 1];
  const driveState = context?.currentDriveState;
  const down = driveState?.down ?? lastPlay?.down ?? 1;
  const yardsLeft = driveState?.yardsLeft ?? lastPlay?.yardsLeft ?? 10;
  const fieldPosition = driveState?.fieldPosition ?? lastPlay?.startingFP ?? kickoffStartFieldPosition();
  const situation: FieldSituation = {
    down,
    yardsLeft,
    fieldPosition,
    label: driveState?.phase === 'try'
      ? 'Try'
      : !driveState && lastPlay
        ? lastPlay.header
        : buildNextHeader(fieldPosition, down, yardsLeft),
    driveNum: driveState?.drive.driveNum ?? lastDrive?.driveNum ?? null,
    previousPlayYards: lastPlay && driveState && lastPlay.driveId === driveState.drive.id
      ? lastPlay.yardsGained
      : 0,
    lastPlayText: lastPlay?.text ?? '',
  };
  const isTeamAOnOffense = Boolean(context && context.currentOffense?.id === context.simGame.teamA.id);
  const isBusy = phase === 'preparing' || phase === 'advancing' || phase === 'finalizing';
  const userSide: GameSimUserSide = driveState?.phase === 'try'
    ? null
    : context?.userTeamId && context.currentOffense?.id === context.userTeamId
      ? 'offense'
      : context?.userTeamId && context.currentDefense?.id === context.userTeamId
        ? 'defense'
        : null;
  const userTimeoutsRemaining = context?.userTeamId === context?.simGame.teamA.id
    ? context?.simGame.timeoutsRemainingA ?? 0
    : context?.userTeamId === context?.simGame.teamB.id
      ? context?.simGame.timeoutsRemainingB ?? 0
      : 0;
  const offenseLead = context?.currentOffense
    ? getOffenseLead(context.simGame, context.currentOffense)
    : 0;
  const managementClock = {
    quarter: context?.simGame.quarter ?? 1,
    secondsLeft: context?.simGame.clockSecondsLeft ?? SECONDS_PER_QUARTER,
    clockRunning: context?.simGame.clockRunning ?? false,
  };

  return {
    situation,
    isTeamAOnOffense,
    isBusy,
    quarter: context?.simGame.quarter ?? 1,
    clockSecondsLeft: context?.simGame.clockSecondsLeft ?? SECONDS_PER_QUARTER,
    inOvertime: context?.inOvertime ?? false,
    overtimeCount: context?.simGame.overtime ?? 0,
    timeoutsRemainingA: context?.simGame.timeoutsRemainingA ?? 3,
    timeoutsRemainingB: context?.simGame.timeoutsRemainingB ?? 3,
    userSide,
    canUseTimeout: Boolean(userSide) && !context?.inOvertime && userTimeoutsRemaining > 0,
    canShowSpike: userSide === 'offense'
      && !context?.inOvertime
      && Boolean(driveState)
      && canShowSpike(driveState?.down ?? 1, managementClock),
    canShowKneel: userSide === 'offense'
      && !context?.inOvertime
      && Boolean(driveState)
      && canShowKneel(offenseLead, managementClock),
  };
};
