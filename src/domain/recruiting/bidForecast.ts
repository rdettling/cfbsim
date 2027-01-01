import type { RecruitingSimulationState } from '../../types/recruiting';
import { buildAiRecruitingFitLookup, buildAiRecruitingSnapshot } from './aiSnapshot';
import { planAiRecruitingDecisions } from './aiStrategy';
import { RECRUITING } from './config';
import type { RecruitingContext } from './context';
import { calculateInitialInterest, calculateInterestGain, roundRecruitingValue } from './rules';
import { getRecruitingInterestTotal } from './standings';

export interface ProjectedRecruitingOffer {
  teamId: number;
  points: number;
  currentInterest: number;
  projectedInterest: number;
}

export const getRecruitingBidForecast = (
  state: RecruitingSimulationState,
  context: RecruitingContext,
  userTeamId: number,
) => {
  const rivalsByProspect = new Map<number, ProjectedRecruitingOffer[]>();
  if (state.status !== 'active') return { userAllocations: {}, rivalsByProspect };

  const fits = buildAiRecruitingFitLookup(state, context);
  const snapshot = buildAiRecruitingSnapshot(state, context, fits);
  const decisions = planAiRecruitingDecisions(snapshot, state.teams.map(team => team.teamId));
  const prospectsById = new Map(state.prospects.map(prospect => [prospect.id, prospect]));
  const userAllocations = decisions.find(decision => decision.teamId === userTeamId)!.allocations;

  for (const { teamId, board, allocations } of decisions) {
    if (teamId === userTeamId) continue;
    const teamFits = fits.get(teamId)!;
    for (const id of board) {
      const prospect = prospectsById.get(id)!;
      const prior = prospect.interest.find(entry => entry.teamId === teamId);
      const points = allocations[id] ?? 0;
      if ((prior?.lifetimePoints ?? 0) + points < RECRUITING.meaningfulPursuitPoints) continue;
      const fit = prior?.fit ?? teamFits.get(id)!;
      const interest = prior ? getRecruitingInterestTotal(prior) : calculateInitialInterest(fit);
      const projectedInterest = roundRecruitingValue(interest + calculateInterestGain(points, fit));
      const rivals = rivalsByProspect.get(id) ?? [];
      rivals.push({ teamId, points, currentInterest: roundRecruitingValue(interest), projectedInterest });
      rivalsByProspect.set(id, rivals);
    }
  }
  for (const rivals of rivalsByProspect.values()) {
    rivals.sort((left, right) => right.projectedInterest - left.projectedInterest || left.teamId - right.teamId);
  }
  return { userAllocations, rivalsByProspect };
};
