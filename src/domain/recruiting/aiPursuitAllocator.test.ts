import { describe, expect, it } from 'vitest';
import type {
  AiPublicProspect,
  AiRecruitingTeamSnapshot,
} from '../../types/recruiting';
import type { AiRecruitingCandidate } from './aiCandidates';
import { admitAiRecruitingPursuits, findRecruitingChallenge } from './aiPursuitAllocator';
import { RECRUITING } from './config';

const team = (
  teamId: number,
  overrides: Partial<AiRecruitingTeamSnapshot> = {},
): AiRecruitingTeamSnapshot => ({
  teamId,
  pointBudget: 40,
  perProspectCap: 25,
  boardLimit: 25,
  board: [],
  commitmentIds: [],
  remainingBaseSlots: 2,
  remainingTargetSlots: 2,
  remainingMaximumSlots: 4,
  positions: {
    qb: {
      returning: 0,
      committed: 0,
      projected: 0,
      starters: 1,
      softTarget: 2,
      starterShortage: 1,
      softDeficit: 2,
    },
    wr: {
      returning: 2,
      committed: 0,
      projected: 2,
      starters: 2,
      softTarget: 4,
      starterShortage: 0,
      softDeficit: 2,
    },
  },
  prospectFits: [],
  ...overrides,
});

const candidate = (
  id: number,
  position: string,
  score: number,
  stars = 3,
): AiRecruitingCandidate => ({
  prospect: {
    id,
    nationalRank: id,
    position,
    stars,
    preferenceWeights: {
      prestige: 25,
      proximity: 25,
      playingTime: 25,
      recentSuccess: 25,
    },
    committedTeamId: null,
    interest: [],
  } satisfies AiPublicProspect,
  fit: 50,
  ownInterest: 20,
  lifetimePoints: 0,
  competitorInterest: 20,
  establishedRivals: 1,
  weeklyInterestGain: 25,
  competitionViability: 100,
  biddingRisk: 0,
  publicValue: score,
  tie: id / 100,
});

describe('AI pursuit admission', () => {
  it('fills only the team’s own fundable openings, independent of candidate order', () => {
    const source = team(1, { pointBudget: 2 * RECRUITING.meaningfulPursuitPoints - 1 });
    const featured = candidate(1, 'qb', 90);
    const other = candidate(2, 'wr', 80);
    const ids = (candidates: AiRecruitingCandidate[]) =>
      admitAiRecruitingPursuits(source, candidates, [], {}, 2).admitted.map(entry => entry.prospect.id);
    expect(ids([featured, other])).toEqual([1]);
    expect(ids([other, featured])).toEqual([1]);
  });

  it('recomputes starter shortages and respects the cap', () => {
    const sourceTeam = team(1, { pointBudget: 2 * RECRUITING.meaningfulPursuitPoints });
    sourceTeam.positions.wr = {
      ...sourceTeam.positions.wr,
      returning: 1,
      projected: 1,
      starterShortage: 1,
    };
    const result = admitAiRecruitingPursuits(sourceTeam, [
      candidate(1, 'qb', 90),
      candidate(2, 'qb', 85),
      candidate(3, 'wr', 60),
    ], [], {}, 2);
    expect(result.admitted.map(entry => entry.prospect.id)).toEqual([1, 3]);
    expect(result.remainingBudget).toBe(0);

    const capped = admitAiRecruitingPursuits(
      team(1, { pointBudget: 30, perProspectCap: RECRUITING.meaningfulPursuitPoints - 1 }),
      [candidate(1, 'qb', 90)], [], {}, 2,
    );
    expect(capped).toEqual({ admitted: [], remainingBudget: 30 });
  });

  it('uses a spare challenge to create a second bidder in a reachable race', () => {
    const singleRival = candidate(1, 'wr', 60);
    const crowded = { ...candidate(2, 'qb', 90), establishedRivals: 2 };
    const unreachable = { ...candidate(3, 'qb', 90), competitorInterest: 70 };

    expect(findRecruitingChallenge(team(1), [crowded, unreachable, singleRival], [], [], false))
      .toBe(singleRival);
  });
});
