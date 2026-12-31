import type {
  AiRecruitingDecision,
  AiRecruitingMarket,
  AiRecruitingSnapshot,
  AiRecruitingTeamSnapshot,
} from '../../types/recruiting';
import { allocateAiRecruitingBudget } from './aiAllocation';
import {
  buildAiRecruitingCandidates,
  orderAiRecruitingCandidates,
} from './aiCandidates';
import { admitAiRecruitingPursuits } from './aiPursuitAllocator';
import { RECRUITING } from './config';

export interface AssistedRecruitingPlan {
  teamId: number;
  allocations: Record<number, number>;
}

const planTeamRecruitingDecision = (
  market: AiRecruitingMarket,
  team: AiRecruitingTeamSnapshot,
  manualMinimums?: Record<number, number>,
): AiRecruitingDecision => {
  const candidates = buildAiRecruitingCandidates(market, team);
  const minimums = manualMinimums ?? {};
  const active =
    team.remainingTargetSlots > 0
      ? candidates.filter(
          candidate =>
            team.board.includes(candidate.prospect.id) &&
            candidate.lifetimePoints +
              (minimums[candidate.prospect.id] ?? 0) >=
              RECRUITING.meaningfulPursuitPoints,
        )
      : [];
  // Leave space to pursue alternatives while behind in known races.
  const leadingPursuits = active.filter(
    candidate => candidate.ownInterest >= candidate.competitorInterest,
  ).length;
  const openPursuitSlots = Math.max(0, team.remainingTargetSlots - leadingPursuits);
  const occupiedBoardSlots = manualMinimums ? team.board.length : active.length;
  const maximumAdmissions = Math.min(
    openPursuitSlots,
    RECRUITING.boardLimit - occupiedBoardSlots,
  );
  const admitted = admitAiRecruitingPursuits(
    team,
    candidates,
    active,
    minimums,
    maximumAdmissions,
  );
  const orderedActive = orderAiRecruitingCandidates([...active, ...admitted], team);
  const preservedBoard = manualMinimums ? team.board : [];
  const board = [
    ...preservedBoard,
    ...orderedActive
      .map(candidate => candidate.prospect.id)
      .filter(prospectId => !preservedBoard.includes(prospectId)),
  ].slice(0, RECRUITING.boardLimit);
  const allocations =
    team.remainingTargetSlots > 0
      ? allocateAiRecruitingBudget(team, active, admitted, minimums)
      : { ...minimums };
  const offBoardAllocations = Object.keys(allocations)
    .map(Number)
    .filter(prospectId => !board.includes(prospectId));
  if (offBoardAllocations.length > 0) {
    throw new Error(
      `AI recruiting planned off-board allocations for team ${team.teamId}: ${offBoardAllocations.join(', ')}.`,
    );
  }
  const prior = new Set(team.board);
  const next = new Set(board);
  return {
    teamId: team.teamId,
    board,
    allocations,
    diagnostics: {
      targetsAdded: board.filter(id => !prior.has(id)).length,
      targetsRemoved: team.board.filter(id => !next.has(id)).length,
      meaningfulTargets: orderedActive.length,
      budgetAllocated: Object.values(allocations).reduce(
        (sum, points) => sum + points,
        0,
      ),
      pursuitsAdmitted: admitted.length,
    },
  };
};

const planRecruitingDecisions = (
  { teams, ...market }: AiRecruitingSnapshot,
  teamIds: number[],
  assisted?: AssistedRecruitingPlan,
): AiRecruitingDecision[] =>
  [...new Set(teamIds)]
    .sort((left, right) => left - right)
    .map(teamId => {
      const team = teams.find(candidate => candidate.teamId === teamId);
      if (!team) {
        throw new Error(`AI recruiting snapshot is missing team ${teamId}.`);
      }
      return planTeamRecruitingDecision(
        market,
        team,
        assisted?.teamId === teamId ? assisted.allocations : undefined,
      );
    });

export const planAiRecruitingDecisions = (
  snapshot: AiRecruitingSnapshot,
  aiTeamIds: number[],
) => planRecruitingDecisions(snapshot, aiTeamIds);

export const planAssistedRecruitingDecisions = (
  snapshot: AiRecruitingSnapshot,
  teamIds: number[],
  assisted: AssistedRecruitingPlan,
) => planRecruitingDecisions(snapshot, teamIds, assisted);
