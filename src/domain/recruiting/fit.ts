import type { Team } from '../../types/domain';
import type { RecruitingProspect } from '../../types/recruiting';
import { ROSTER } from '../rosterConfig';
import { RECRUITING_STAR_POLICY, STAR_FRESHMAN_RATING_ESTIMATES } from './config';
import type { RecruitingContext } from './context';

const clamp = (value: number, min = 0, max = 100) =>
  Math.min(max, Math.max(min, value));
const round3 = (value: number) => Math.round(value * 1000) / 1000;
const prestigeRatio = (prestige: number) => (clamp(prestige, 1, 7) - 1) / 6;

export const calculatePrestigeFit = (prestige: number) =>
  round3(prestigeRatio(prestige) * 100);

export const calculateElitePrestigeFit = (prestige: number) =>
  round3(prestigeRatio(prestige) ** 2 * 100);

export const calculateProximityFit = (
  prospectState: string,
  teamState: string,
) =>
  prospectState.trim().toUpperCase() === teamState.trim().toUpperCase()
    ? 100
    : 0;

export const calculateRecentSuccessFit = (rank: number, teamCount: number) => {
  if (teamCount <= 1) return 100;
  if (!Number.isFinite(rank) || rank < 1 || rank > teamCount) return 50;
  return round3(((teamCount - rank) / (teamCount - 1)) * 100);
};

export const calculatePlayingTimeFit = (
  prospect: Pick<
    RecruitingProspect,
    'position' | 'stars'
  >,
  teamId: number,
  context: RecruitingContext,
) => {
  const config = ROSTER[prospect.position];
  if (!config || config.starters <= 0 || config.total <= 0) return 0;
  const expectedRating =
    STAR_FRESHMAN_RATING_ESTIMATES[prospect.stars] ??
    STAR_FRESHMAN_RATING_ESTIMATES[1];
  const depth = context.rostersByTeamId
    .get(teamId)
    ?.positions.get(prospect.position);
  const firstWeaker = depth?.ratings.findIndex(
    rating => rating < expectedRating,
  );
  const stronger =
    firstWeaker === undefined
      ? 0
      : firstWeaker === -1
        ? depth!.ratings.length
        : firstWeaker;
  const starterPath =
    clamp((config.starters - stronger) / config.starters, 0, 1) * 100;
  const rosterRoom =
    clamp((config.total - (depth?.count ?? 0)) / config.total, 0, 1) * 100;
  return round3(starterPath * 0.75 + rosterRoom * 0.25);
};

export const calculateTeamFit = (
  prospect: Pick<
    RecruitingProspect,
    | 'state'
    | 'stars'
    | 'position'
    | 'preferenceWeights'
  >,
  team: Team,
  context: RecruitingContext,
) => {
  const weights = prospect.preferenceWeights;
  const policy = RECRUITING_STAR_POLICY[prospect.stars];
  const linearPrestigeFit = calculatePrestigeFit(team.prestige);
  const preferenceFit =
    linearPrestigeFit * weights.prestige +
    calculateProximityFit(prospect.state, team.state) * weights.proximity +
    calculatePlayingTimeFit(prospect, team.id, context) *
      weights.playingTime +
    calculateRecentSuccessFit(team.ranking, context.teamCount) *
      weights.recentSuccess;
  const fit = preferenceFit / 100;
  if (!policy.prestigeWeight) return round3(clamp(fit));

  const prestigeInput = policy.roundPrestigeInput
    ? linearPrestigeFit / 100
    : prestigeRatio(team.prestige);
  const prestigeFit = round3(prestigeInput ** policy.prestigeExponent * 100);
  return round3(clamp(fit * (1 - policy.prestigeWeight) + prestigeFit * policy.prestigeWeight));
};
