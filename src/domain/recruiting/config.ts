import type { RecruitingRound } from '../../types/recruiting';
import {
  FINAL_ROSTER_SIZE,
  MAX_ROSTER_SIZE,
  ROSTER_OVERSIGN_ALLOWANCE,
} from '../rosterConfig';

export const RECRUITING = {
  rounds: 6,
  boardLimit: 25,
  initialContenders: 10,
  meaningfulPursuitPoints: 20,
  commitmentThreshold: 55,
  commitmentLead: 10,
  rosterSize: FINAL_ROSTER_SIZE,
  maxRosterSize: MAX_ROSTER_SIZE,
  oversignAllowance: ROSTER_OVERSIGN_ALLOWANCE,
  ratingRangeWidth: 10,
} as const;

export const AI_RECRUITING = {
  publicValueStarsWeight: 0.9,
  publicValueRankWeight: 0.1,
  scoreValueWeight: 0.35,
  scoreFitWeight: 0.3,
  scoreNeedWeight: 0.25,
  scoreCompetitionWeight: 0.1,
  starterShortageNeed: 100,
  softDeficitNeed: 70,
  otherNeed: 20,
  targetOversignings: 2,
  depthFitBonusThreshold: 40,
  depthFitBonusWeight: 0.7,
  rosterFillRounds: 2,
  eliteRace: {
    maxGapInWeeklyGains: 1.5,
    crowdPenaltyPerAdditionalRival: 40,
    gapPenaltyWeight: 0.3,
  },
  depthRace: {
    entryPenalty: 65,
    gapPenaltyWeight: 1.2,
  },
} as const;

interface RecruitingStarPolicy {
  elite: boolean;
  firstContestedWeek: RecruitingRound;
  firstUnopposedWeek: RecruitingRound;
  prestigeWeight: number;
  prestigeExponent: number;
  roundPrestigeInput: boolean;
  scoutingWeight: number;
  priorityBonus: number;
  preferredFit: number;
  rewardsDepthFit: boolean;
}

const depthRecruit: RecruitingStarPolicy = {
  elite: false,
  firstContestedWeek: 1,
  firstUnopposedWeek: 1,
  prestigeWeight: 0,
  prestigeExponent: 1,
  roundPrestigeInput: false,
  scoutingWeight: 80,
  priorityBonus: 0,
  preferredFit: 0,
  rewardsDepthFit: true,
};

const fourStarRecruit: RecruitingStarPolicy = {
  elite: true,
  firstContestedWeek: 2,
  firstUnopposedWeek: 3,
  prestigeWeight: 0.9,
  prestigeExponent: 1.7,
  roundPrestigeInput: true,
  scoutingWeight: 56,
  priorityBonus: 24,
  preferredFit: 43,
  rewardsDepthFit: false,
};

export const RECRUITING_STAR_POLICY: Readonly<Record<number, RecruitingStarPolicy>> = {
  1: depthRecruit,
  2: depthRecruit,
  3: { ...depthRecruit, prestigeWeight: 0.65, rewardsDepthFit: false },
  4: fourStarRecruit,
  5: {
    ...fourStarRecruit,
    firstUnopposedWeek: 4,
    prestigeExponent: 2,
    roundPrestigeInput: false,
    scoutingWeight: 8,
    priorityBonus: 53,
    preferredFit: 65,
  },
};

export type RecruitStarCounts = Readonly<Record<number, number>>;

export const RECRUIT_STAR_COUNTS: RecruitStarCounts = {
  5: 32,
  4: 340,
  3: 2800,
  2: 200,
};

export const STAR_FRESHMAN_RATING_ESTIMATES: Readonly<Record<number, number>> = {
  1: 30,
  2: 30,
  3: 50,
  4: 67,
  5: 79,
};
