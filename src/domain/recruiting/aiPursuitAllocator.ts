import type { AiRecruitingTeamSnapshot } from '../../types/recruiting';
import {
  compareAiRecruitingCandidates,
  countCandidatesByPosition,
  type AiRecruitingCandidate,
} from './aiCandidates';
import { RECRUITING } from './config';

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
      const cost = Math.max(
        0,
        RECRUITING.meaningfulPursuitPoints - candidate.lifetimePoints - assigned,
      );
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

  return admitted;
};
