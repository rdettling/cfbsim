import { AUTO_STEP_INSTRUCTION } from '../../domain/sim/clockManagement';
import {
  chooseAutomaticTryAttempt,
  extraPointAllowed,
} from '../../domain/sim/conversions';
import {
  buildAutomaticOffenseSituation,
  chooseAutomaticOffensePlan,
} from '../../domain/sim/playcalling';
import type { ClockTempo } from '../../types/db';
import type {
  InteractiveDriveState,
  InteractiveStepInstruction,
  SimContext,
} from '../../types/sim';
import type {
  GameSimUserSide,
  SimulationDecision,
  SimulationDecisionPrompt,
} from './gameSimTypes';

type DecisionPromptInput = {
  driveState: InteractiveDriveState | null;
  userTeamId: number | null;
  possession: SimContext;
};

type StepInstructionInput = {
  call: SimulationDecision;
  drivePhase: InteractiveDriveState['phase'] | null;
  userTeamId: number | null;
  offenseId: number | null;
  defenseId: number | null;
  selectedTempo: ClockTempo | 'auto';
  timeoutAfterPlay: boolean;
  useArmedTimeout: boolean;
};

const buildDecisionPrompt = (
  state: InteractiveDriveState,
  side: Exclude<GameSimUserSide, null>,
): Extract<SimulationDecisionPrompt, { type: 'scrimmage' }> => ({
  side,
  type: 'scrimmage',
  down: state.down,
  yardsLeft: state.yardsLeft,
  fieldPosition: state.fieldPosition,
});

export const resolveGameSimDecisionPrompt = ({
  driveState,
  userTeamId,
  possession,
}: DecisionPromptInput): SimulationDecisionPrompt | null => {
  if (!driveState || !userTeamId) return null;
  const { offense, defense, game, overtimePossession } = possession;

  if (driveState.phase === 'kickoff') {
    return defense.id === userTeamId ? { type: 'kickoff' } : null;
  }

  if (driveState.phase === 'try' && driveState.tryOrigin) {
    const automaticAttempt = chooseAutomaticTryAttempt({
      game,
      offense,
      origin: driveState.tryOrigin,
      overtimePossession,
    });

    if (offense.id === userTeamId) {
      return {
        ...buildDecisionPrompt(driveState, 'offense'),
        type: 'try',
        allowExtraPoint: extraPointAllowed(game, driveState.tryOrigin),
      };
    }
    if (defense.id === userTeamId && automaticAttempt === 'two_point') {
      return {
        ...buildDecisionPrompt(driveState, 'defense'),
        type: 'try',
        allowExtraPoint: false,
      };
    }
    return null;
  }

  if (offense.id === userTeamId) {
    return buildDecisionPrompt(driveState, 'offense');
  }

  if (defense.id === userTeamId) {
    const automaticPlan = chooseAutomaticOffensePlan(
      buildAutomaticOffenseSituation(possession, driveState),
      'auto',
    );
    if (automaticPlan.action.kind !== 'scrimmage') return null;
    return buildDecisionPrompt(driveState, 'defense');
  }

  return null;
};

export const buildGameSimStepInstruction = ({
  call,
  drivePhase,
  userTeamId,
  offenseId,
  defenseId,
  selectedTempo,
  timeoutAfterPlay,
  useArmedTimeout,
}: StepInstructionInput): InteractiveStepInstruction => {
  if (drivePhase === 'kickoff') {
    return {
      ...AUTO_STEP_INSTRUCTION,
      call: userTeamId !== null && userTeamId === defenseId && call !== 'auto' && call.kind === 'kickoff'
        ? call : 'auto',
    };
  }
  if (offenseId === null || defenseId === null) {
    return {
      ...AUTO_STEP_INSTRUCTION,
      timeoutAfter: { ...AUTO_STEP_INSTRUCTION.timeoutAfter },
    };
  }
  if (drivePhase === 'try') {
    return {
      call,
      tempo: 'auto',
      timeoutAfter: { offense: 'hold', defense: 'hold' },
    };
  }

  const userOnOffense = offenseId === userTeamId;
  const userOnDefense = defenseId === userTeamId;
  const useTimeout = useArmedTimeout && timeoutAfterPlay;
  return {
    call,
    tempo: userOnOffense ? selectedTempo : 'auto',
    timeoutAfter: {
      offense: userOnOffense ? useTimeout ? 'use' : 'hold' : 'auto',
      defense: userOnDefense ? useTimeout ? 'use' : 'hold' : 'auto',
    },
  };
};
