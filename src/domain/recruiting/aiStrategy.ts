import type {
  AiRecruitingDecision,
  AiRecruitingMarket,
  AiRecruitingSnapshot,
  AiRecruitingTeamSnapshot,
} from '../../types/recruiting';
import { allocateAiRecruitingBudget } from './aiAllocation';
import {
  buildAiRecruitingCandidates,
  countCandidatesByPosition,
  orderAiRecruitingCandidates,
} from './aiCandidates';
import { admitAiRecruitingPursuits, findRecruitingChallenge } from './aiPursuitAllocator';
import { AI_RECRUITING, RECRUITING } from './config';
import { calculateInterestGain } from './rules';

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
  const qualified =
    team.remainingTargetSlots > 0
      ? candidates.filter(
          candidate =>
            team.board.includes(candidate.prospect.id) &&
            candidate.lifetimePoints +
              (minimums[candidate.prospect.id] ?? 0) >=
              RECRUITING.meaningfulPursuitPoints,
        )
      : [];
  const leading = qualified.filter(candidate => {
    const manualBid = minimums[candidate.prospect.id] ?? 0;
    const interest = candidate.ownInterest + calculateInterestGain(manualBid, candidate.fit);
    return interest > candidate.competitorInterest;
  });
  const coveredByPosition = countCandidatesByPosition(leading);
  const needsStarters = Object.entries(team.positions).some(([position, need]) =>
    need.starterShortage > (coveredByPosition.get(position) ?? 0),
  );
  const fillingOpenSlots = market.remainingRounds <= AI_RECRUITING.rosterFillRounds &&
    (leading.length < team.remainingBaseSlots || needsStarters);
  const active = fillingOpenSlots ? leading : qualified;
  const admissionCandidates = fillingOpenSlots
    ? candidates.filter(candidate => candidate.ownInterest >= candidate.competitorInterest)
    : candidates;
  const openPursuitSlots = Math.max(0, team.remainingTargetSlots - leading.length);
  const occupiedBoardSlots = manualMinimums ? team.board.length : active.length;
  const maximumAdmissions = Math.min(
    openPursuitSlots,
    team.boardLimit - occupiedBoardSlots,
  );
  const { admitted, remainingBudget } = admitAiRecruitingPursuits(
    team,
    admissionCandidates,
    active,
    minimums,
    maximumAdmissions,
  );
  // Fund normal class needs first. Use one remaining board slot for a winnable race.
  const canOpenChallenge = !fillingOpenSlots && market.remainingRounds > 1 &&
    remainingBudget >= RECRUITING.meaningfulPursuitPoints && active.length + admitted.length <= team.remainingTargetSlots;
  const challenge = (canOpenChallenge || fillingOpenSlots) && team.remainingTargetSlots > 0 &&
    occupiedBoardSlots + admitted.length < team.boardLimit
    ? findRecruitingChallenge(team, candidates, active, admitted, fillingOpenSlots)
    : undefined;
  const retained = challenge && fillingOpenSlots && !active.includes(challenge) ? [...active, challenge] : active;
  if (challenge && !fillingOpenSlots) admitted.push(challenge);
  const orderedActive = orderAiRecruitingCandidates([...retained, ...admitted], team);
  const preservedBoard = manualMinimums ? team.board : [];
  const board = [
    ...preservedBoard,
    ...orderedActive
      .map(candidate => candidate.prospect.id)
      .filter(prospectId => !preservedBoard.includes(prospectId)),
  ].slice(0, team.boardLimit);
  const allocations =
    team.remainingTargetSlots > 0
      ? allocateAiRecruitingBudget(team, retained, admitted, minimums)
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
