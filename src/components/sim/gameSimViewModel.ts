import { SECONDS_PER_QUARTER } from '../../domain/sim/clock';
import { canShowKneel, canShowSpike } from '../../domain/sim/clockManagement';
import { SIM_TUNING } from '../../domain/sim/config';
import { getOffenseLead } from '../../domain/sim/score';
import { buildNextHeader } from '../../domain/sim/ui';
import type { Drive, Play } from '../../types/game';
import type { GameSimulation } from '../../types/sim';
import type { GameSimSituation, GameSimUserSide, SimulationPhase } from './gameSimTypes';

type GameSimViewContext = {
  simulation: GameSimulation;
  userTeamId: number | null;
};

type GameSimViewModelInput = {
  phase: SimulationPhase;
  lastDrive: Drive | null;
  context: GameSimViewContext | null;
};

type FieldSituation = GameSimSituation & {
  label: string;
  driveNum: number | null;
  previousPlay: Pick<Play, 'id' | 'startingFP' | 'yardsGained'> | null;
  lastPlayText: string;
};

export const buildGameSimViewModel = ({
  phase,
  lastDrive,
  context,
}: GameSimViewModelInput) => {
  const lastPlay = lastDrive?.plays[lastDrive.plays.length - 1];
  const driveState = context?.simulation.driveState;
  const kickoffPending = driveState?.phase === 'kickoff' && driveState.playCount === 0;
  const tryPending = driveState?.phase === 'try';
  const possession = context?.simulation.possession;
  const game = possession?.game;
  const inOvertime = Boolean(game?.overtime);
  const down = driveState?.down ?? lastPlay?.down ?? 1;
  const yardsLeft = driveState?.yardsLeft ?? lastPlay?.yardsLeft ?? 10;
  const fieldPosition = driveState?.fieldPosition ?? lastPlay?.startingFP ?? SIM_TUNING.kickoffs.touchbackSpot;
  const situation: FieldSituation = {
    down,
    yardsLeft,
    fieldPosition,
    label: kickoffPending ? 'Kickoff'
      : tryPending
        ? 'Try'
      : possession
        ? buildNextHeader(fieldPosition, down, yardsLeft, possession.offense, possession.defense)
        : lastPlay?.header ?? '',
    driveNum: driveState?.drive.driveNum ?? lastDrive?.driveNum ?? null,
    previousPlay: lastPlay
      && driveState?.phase === 'scrimmage'
      && !game?.winner
      && lastPlay.driveId === driveState.drive.id
      && lastPlay.yardsGained !== 0
      && lastPlay.startingFP + lastPlay.yardsGained === fieldPosition
      ? lastPlay
      : null,
    lastPlayText: lastPlay?.text ?? '',
  };
  const isTeamAOnOffense = Boolean(possession && possession.offense.id === possession.game.teamA.id);
  const isBusy = phase === 'preparing' || phase === 'advancing' || phase === 'finalizing';
  const userSide: GameSimUserSide = tryPending || driveState?.phase === 'kickoff'
    ? null
    : context?.userTeamId && possession?.offense.id === context.userTeamId
      ? 'offense'
      : context?.userTeamId && possession?.defense.id === context.userTeamId
        ? 'defense'
        : null;
  const userTimeoutsRemaining = context?.userTeamId === game?.teamA.id
    ? game?.timeoutsRemainingA ?? 0
    : context?.userTeamId === game?.teamB.id
      ? game?.timeoutsRemainingB ?? 0
      : 0;
  const offenseLead = possession
    ? getOffenseLead(possession.game, possession.offense)
    : 0;
  const managementClock = {
    quarter: game?.quarter ?? 1,
    secondsLeft: game?.clockSecondsLeft ?? SECONDS_PER_QUARTER,
    clockRunning: game?.clockRunning ?? false,
  };

  return {
    situation,
    kickoffPending,
    tryPending,
    isTeamAOnOffense,
    isBusy,
    quarter: game?.quarter ?? 1,
    clockSecondsLeft: game?.clockSecondsLeft ?? SECONDS_PER_QUARTER,
    inOvertime,
    overtimeCount: game?.overtime ?? 0,
    timeoutsRemainingA: game?.timeoutsRemainingA ?? 3,
    timeoutsRemainingB: game?.timeoutsRemainingB ?? 3,
    userSide,
    canUseTimeout: Boolean(userSide) && !inOvertime && userTimeoutsRemaining > 0,
    canShowSpike: userSide === 'offense'
      && !inOvertime
      && Boolean(driveState)
      && canShowSpike(driveState?.down ?? 1, managementClock),
    canShowKneel: userSide === 'offense'
      && !inOvertime
      && Boolean(driveState)
      && canShowKneel(offenseLead, managementClock),
  };
};
