import type {
  AiPublicProspect,
  AiRecruitingMarket,
  AiRecruitingTeamSnapshot,
} from '../../types/recruiting';
import { AI_RECRUITING, RECRUITING, RECRUITING_STAR_POLICY } from './config';
import { createSeededRandom } from '../utils/random';
import {
  calculateInterestGain,
  roundRecruitingValue,
} from './rules';
import { buildPublicRecruitingValues } from './publicValue';

export interface AiRecruitingCandidate {
  prospect: AiPublicProspect;
  fit: number;
  ownInterest: number;
  lifetimePoints: number;
  competitorInterest: number;
  competitionViability: number;
  biddingRisk: number;
  publicValue: number;
  tie: number;
}

export interface AiRecruitingCandidatePriority {
  starterShortage: boolean;
  score: number;
  tie: number;
  prospectId: number;
}

const clamp = (value: number, minimum = 0, maximum = 100) =>
  Math.min(maximum, Math.max(minimum, value));

const needValue = (
  team: AiRecruitingTeamSnapshot,
  position: string,
  selectedAtPosition: number,
) => {
  const need = team.positions[position];
  if (!need) return AI_RECRUITING.otherNeed;
  if (need.projected + selectedAtPosition < need.starters) {
    return AI_RECRUITING.starterShortageNeed;
  }
  if (need.projected + selectedAtPosition < need.softTarget) {
    return AI_RECRUITING.softDeficitNeed;
  }
  return AI_RECRUITING.otherNeed;
};

export const scoreAiRecruitingCandidate = (
  candidate: AiRecruitingCandidate,
  team: AiRecruitingTeamSnapshot,
  selectedByPosition: ReadonlyMap<string, number>,
) => {
  const policy = RECRUITING_STAR_POLICY[candidate.prospect.stars];
  const fitPriority = policy.rewardsDepthFit
    ? (candidate.fit - AI_RECRUITING.depthFitBonusThreshold) * AI_RECRUITING.depthFitBonusWeight
    : 0;
  const position = candidate.prospect.position;
  const need = needValue(team, position, selectedByPosition.get(position) ?? 0);
  return (
    candidate.publicValue * AI_RECRUITING.scoreValueWeight +
    candidate.fit * AI_RECRUITING.scoreFitWeight +
    need * AI_RECRUITING.scoreNeedWeight +
    candidate.competitionViability * AI_RECRUITING.scoreCompetitionWeight +
    (candidate.tie - 0.5) * policy.scoutingWeight +
    policy.priorityBonus +
    fitPriority -
    candidate.biddingRisk
  );
};

export const getAiRecruitingCandidatePriority = (
  team: AiRecruitingTeamSnapshot,
  candidate: AiRecruitingCandidate,
  selectedByPosition: ReadonlyMap<string, number>,
): AiRecruitingCandidatePriority => {
  const position = candidate.prospect.position;
  const need = team.positions[position];
  return {
    starterShortage: Boolean(
      !RECRUITING_STAR_POLICY[candidate.prospect.stars].elite &&
        need &&
        need.projected +
          (selectedByPosition.get(position) ?? 0) <
          need.starters,
    ),
    score: scoreAiRecruitingCandidate(
      candidate,
      team,
      selectedByPosition,
    ),
    tie: candidate.tie,
    prospectId: candidate.prospect.id,
  };
};

export const compareAiRecruitingCandidatePriorities = (
  left: AiRecruitingCandidatePriority,
  right: AiRecruitingCandidatePriority,
) =>
  Number(right.starterShortage) - Number(left.starterShortage) ||
  right.score - left.score ||
  left.tie - right.tie ||
  left.prospectId - right.prospectId;

export const compareAiRecruitingCandidates = (
  left: AiRecruitingCandidate,
  right: AiRecruitingCandidate,
  team: AiRecruitingTeamSnapshot,
  selectedByPosition: ReadonlyMap<string, number>,
) =>
  compareAiRecruitingCandidatePriorities(
    getAiRecruitingCandidatePriority(
      team,
      left,
      selectedByPosition,
    ),
    getAiRecruitingCandidatePriority(
      team,
      right,
      selectedByPosition,
    ),
  );

export const countCandidatesByPosition = (
  candidates: AiRecruitingCandidate[],
) => {
  const counts = new Map<string, number>();
  candidates.forEach(candidate => {
    counts.set(
      candidate.prospect.position,
      (counts.get(candidate.prospect.position) ?? 0) + 1,
    );
  });
  return counts;
};

export const orderAiRecruitingCandidates = (
  candidates: AiRecruitingCandidate[],
  team: AiRecruitingTeamSnapshot,
) => {
  const remaining = [...candidates];
  const selectedByPosition = new Map<string, number>();
  const ordered: AiRecruitingCandidate[] = [];
  while (remaining.length > 0) {
    const next = remaining.reduce((best, candidate) =>
      compareAiRecruitingCandidates(
        candidate,
        best,
        team,
        selectedByPosition,
      ) < 0
        ? candidate
        : best,
    );
    ordered.push(next);
    selectedByPosition.set(
      next.prospect.position,
      (selectedByPosition.get(next.prospect.position) ?? 0) + 1,
    );
    remaining.splice(remaining.indexOf(next), 1);
  }
  return ordered;
};

export const buildAiRecruitingCandidates = (
  market: AiRecruitingMarket,
  team: AiRecruitingTeamSnapshot,
) => {
  if (team.remainingMaximumSlots <= 0) {
    return [] as AiRecruitingCandidate[];
  }
  const prospectsById = new Map(
    market.prospects.map(prospect => [prospect.id, prospect]),
  );
  const random = createSeededRandom(market.seed);
  const publicValues = buildPublicRecruitingValues(market.prospects);
  return team.prospectFits.flatMap(teamFit => {
    const prospect = prospectsById.get(teamFit.prospectId);
    if (
      !prospect ||
      !teamFit.canAccept ||
      prospect.committedTeamId !== null
    ) {
      return [];
    }
    const ownEntry = prospect.interest.find(
      entry => entry.teamId === team.teamId,
    );
    const ownInterest =
      ownEntry?.totalInterest ??
      roundRecruitingValue(teamFit.fit * 0.4);
    let competitorInterest = 0;
    let establishedRivals = 0;
    for (const entry of prospect.interest) {
      if (entry.teamId === team.teamId) continue;
      competitorInterest = Math.max(competitorInterest, entry.totalInterest);
      if (entry.lifetimePoints >= RECRUITING.meaningfulPursuitPoints) establishedRivals++;
    }
    const weeklyGain = calculateInterestGain(team.perProspectCap, teamFit.fit);
    const maxCatchup = roundRecruitingValue(weeklyGain * market.remainingRounds);
    const gap = Math.max(0, competitorInterest - ownInterest);
    const policy = RECRUITING_STAR_POLICY[prospect.stars];
    const { elite } = policy;
    const fillingOpenSlots = market.remainingRounds <= AI_RECRUITING.rosterFillRounds &&
      team.remainingBaseSlots > 0;
    const likelyTooLate = elite
      ? gap > weeklyGain * AI_RECRUITING.eliteRace.maxGapInWeeklyGains
      : gap > RECRUITING.commitmentLead / 2 &&
        competitorInterest >= RECRUITING.commitmentThreshold - weeklyGain;
    if (
      gap > maxCatchup ||
      (fillingOpenSlots && gap > 0) ||
      likelyTooLate
    ) {
      return [];
    }
    const openingRisk = Math.max(0, policy.preferredFit - teamFit.fit);
    const entryRisk = !ownEntry && competitorInterest > 0
      ? (elite
          ? Math.max(0, establishedRivals - 1) * AI_RECRUITING.eliteRace.crowdPenaltyPerAdditionalRival
          : AI_RECRUITING.depthRace.entryPenalty)
      : 0;
    const gapWeight = (elite ? AI_RECRUITING.eliteRace : AI_RECRUITING.depthRace).gapPenaltyWeight;
    return [
      {
        prospect,
        fit: teamFit.fit,
        ownInterest,
        lifetimePoints: ownEntry?.lifetimePoints ?? 0,
        competitorInterest,
        competitionViability: clamp(100 - (gap / Math.max(1, maxCatchup)) * 100),
        biddingRisk: openingRisk + entryRisk + gap * gapWeight,
        publicValue:
          publicValues.get(prospect.id) ??
          prospect.stars * 20 * AI_RECRUITING.publicValueStarsWeight,
        tie: random
          .fork(
            `ai:candidate:${market.year}:${team.teamId}:${prospect.id}`,
          )
          .next(),
      },
    ];
  });
};
