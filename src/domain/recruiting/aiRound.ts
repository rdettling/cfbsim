import type {
  AiRecruitingDecision,
  RecruitingSimulationState,
} from '../../types/recruiting';
import {
  buildAiRecruitingSnapshot,
  type AiRecruitingFitLookup,
} from './aiSnapshot';
import {
  planAiRecruitingDecisions,
  planAssistedRecruitingDecisions,
  type AssistedRecruitingPlan,
} from './aiStrategy';
import type { RecruitingContext } from './context';
import { RecruitingRuleViolationError } from './rules';
import { updateRecruitingBoard, updateRecruitingBoards } from './state';
import { validateAllocations } from './validation';

export const applyAiRecruitingDecisions = (
  source: RecruitingSimulationState,
  decisions: AiRecruitingDecision[],
  context: RecruitingContext,
) => {
  const boardResult = updateRecruitingBoards(
    source,
    decisions.map(decision => ({
      teamId: decision.teamId,
      prospectIds: decision.board,
    })),
    context,
  );
  if (boardResult.violations.length) {
    throw new RecruitingRuleViolationError(boardResult.violations);
  }
  for (const decision of decisions) {
    const violations = validateAllocations(
      boardResult.state,
      decision.teamId,
      decision.allocations,
    );
    if (violations.length) {
      throw new RecruitingRuleViolationError(violations);
    }
  }
  return {
    state: boardResult.state,
    allocations: Object.fromEntries(
      decisions.map(decision => [
        decision.teamId,
        { ...decision.allocations },
      ]),
    ),
  };
};

export type RecruitingRoundSubmission = AssistedRecruitingPlan & { board?: number[] };

export const prepareRecruitingRound = (
  source: RecruitingSimulationState,
  context: RecruitingContext,
  options: {
    manual?: RecruitingRoundSubmission;
    fitLookup?: AiRecruitingFitLookup;
  } = {},
) => {
  const { manual } = options;
  let state = source;
  if (manual?.board) {
    const updated = updateRecruitingBoard(source, manual.teamId, manual.board, context);
    if (updated.violations.length) {
      throw new RecruitingRuleViolationError(updated.violations);
    }
    state = updated.state;
  }
  const teamIds = state.teams.map(team => team.teamId);
  const snapshot = buildAiRecruitingSnapshot(state, context, options.fitLookup);
  const decisions = manual && Object.values(manual.allocations).some(points => points > 0)
    ? planAssistedRecruitingDecisions(snapshot, teamIds, manual)
    : planAiRecruitingDecisions(snapshot, teamIds);
  return { decisions, ...applyAiRecruitingDecisions(state, decisions, context) };
};
