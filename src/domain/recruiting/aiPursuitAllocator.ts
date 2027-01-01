import type { AiRecruitingTeamSnapshot } from '../../types/recruiting';
import {
  compareAiRecruitingCandidates,
  countCandidatesByPosition,
  type AiRecruitingCandidate,
} from './aiCandidates';
import { getPursuitOpeningCost } from './aiAllocation';
import { RECRUITING, RECRUITING_STAR_POLICY } from './config';

export const admitAiRecruitingPursuits = (
  team: AiRecruitingTeamSnapshot,
  candidates: AiRecruitingCandidate[],
  active: AiRecruitingCandidate[],
  minimums: Record<number, number>,
  maximumAdmissions: number,
) => {
  const selected = new Set(active);
  const selectedByPosition = countCandidatesByPosition(active);
  let remainingBudget =
    team.pointBudget -
    Object.values(minimums).reduce((sum, points) => sum + points, 0);
  const admitted: AiRecruitingCandidate[] = [];

  while (admitted.length < maximumAdmissions) {
    let best: AiRecruitingCandidate | undefined;
    let bestCost = 0;
    for (const candidate of candidates) {
      const assigned = minimums[candidate.prospect.id] ?? 0;
      const cost = getPursuitOpeningCost(candidate.lifetimePoints, assigned);
      if (
        selected.has(candidate) ||
        cost > remainingBudget ||
        assigned + cost > team.perProspectCap
      ) {
        continue;
      }
      if (
        !best ||
        compareAiRecruitingCandidates(candidate, best, team, selectedByPosition) < 0
      ) {
        best = candidate;
        bestCost = cost;
      }
    }
    if (!best) break;
    admitted.push(best);
    selected.add(best);
    const { position } = best.prospect;
    selectedByPosition.set(position, (selectedByPosition.get(position) ?? 0) + 1);
    remainingBudget -= bestCost;
  }

  return { admitted, remainingBudget };
};

export const findRecruitingChallenge = (
  team: AiRecruitingTeamSnapshot,
  candidates: AiRecruitingCandidate[],
  active: AiRecruitingCandidate[],
  admitted: AiRecruitingCandidate[],
  fillingOpenSlots: boolean,
) => {
  let best: AiRecruitingCandidate | undefined;
  const selectedByPosition = new Map<string, number>();
  for (const candidate of candidates) {
    if (candidate.ownInterest + candidate.weeklyInterestGain < candidate.competitorInterest) continue;

    const funded = candidate.lifetimePoints >= RECRUITING.meaningfulPursuitPoints;
    if (fillingOpenSlots) {
      const policy = RECRUITING_STAR_POLICY[candidate.prospect.stars];
      if (!policy.elite || candidate.fit < policy.preferredFit || !funded ||
        candidate.ownInterest >= candidate.competitorInterest) continue;
    } else if (funded || candidate.establishedRivals !== 1 ||
      active.includes(candidate) || admitted.includes(candidate)) continue;

    if (!best || compareAiRecruitingCandidates(candidate, best, team, selectedByPosition) < 0) {
      best = candidate;
    }
  }
  return best;
};
