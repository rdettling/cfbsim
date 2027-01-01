import type { RecruitingSimulationState } from '../../../src/types/recruiting';
import type { Team } from '../../../src/types/domain';
import type { PlayerRecord } from '../../../src/types/db';
import type { NamesData } from '../../../src/types/baseData';
import { buildRecruitingResults } from '../../../src/domain/league/recruitingResults';
import { applyProgression } from '../../../src/domain/roster';
import { getRecruitingBidForecast } from '../../../src/domain/recruiting/bidForecast';
import { getRecruitingTeamNeeds } from '../../../src/domain/recruiting/capacity';
import { RECRUITING, RECRUIT_STAR_COUNTS } from '../../../src/domain/recruiting/config';
import { buildRecruitingContext, type RecruitingContext } from '../../../src/domain/recruiting/context';
import { calculateTeamFit } from '../../../src/domain/recruiting/fit';
import { buildCommittedFreshmen } from '../../../src/domain/recruiting/freshmen';
import { generateProspectPool } from '../../../src/domain/recruiting/generation';
import {
  calculateInitialInterest,
  calculateInterestGain,
  getMaxProspectAllocation,
  getRecruitingBoardLimit,
  roundRecruitingValue,
} from '../../../src/domain/recruiting/rules';
import { getRecruitingInterestTotal } from '../../../src/domain/recruiting/standings';
import { createTeamRecruitingStates } from '../../../src/domain/recruiting/state';
import { indexRecruitingState } from '../../../src/domain/recruiting/validation';
import { applyRosterCutIds, assertFinalRosters, recommendRosterCuts } from '../../../src/domain/rosterCuts';
import { recalculateTeamStrengths, setStarters } from '../../../src/domain/rosterRatings';
import { generateWalkOns } from '../../../src/domain/walkOns';
import { createSeededRandom } from '../../../src/domain/utils/random';
import { canRedshirt, startSeniorQuarterback } from './redshirts';
import { runRecruitingCycle } from './recruitingCycle';
import type { EvaluateRunInput } from './evaluationSeason';
import { mean, round } from './evaluationMetrics';

const policyWeeks = {
  reachBids: [3, 4],
  earlyForecastBids: [1, 2],
  midcycleForecastBids: [3, 4],
  splitForecastBids: [2, RECRUITING.rounds],
  finalWeekForecastBids: [RECRUITING.rounds],
  weeklyForecastBids: Array.from({ length: RECRUITING.rounds }, (_, index) => index + 1),
};
type ManualPolicy = keyof typeof policyWeeks;

const runPolicy = (
  initial: RecruitingSimulationState,
  context: RecruitingContext,
  team: Team,
  policy: ManualPolicy,
  aiSignedIds: ReadonlySet<number>,
) => {
  let targetAdds = 0;
  let pointEdits = 0;
  let pointsAssigned = 0;
  let manualWeeks = 0;
  const bidsByProspect = new Set<number>();
  const weeks: readonly number[] = policyWeeks[policy];

  const result = runRecruitingCycle(initial, context, state => {
    if (!weeks.includes(state.round)) return;
    const { teamsById, prospectsById } = indexRecruitingState(state);
    const teamState = teamsById.get(team.id)!;
    const needs = getRecruitingTeamNeeds(teamState, context, prospectsById);
    const cap = getMaxProspectAllocation(teamState.pointBudget);
    const boardLimit = getRecruitingBoardLimit(teamState.oversignCapacity);
    const limit = Math.min(2, needs.remainingMaximumSlots);
    if (!limit) return;

    const board = new Set(teamState.board);
    const prospects = state.prospects.filter(prospect =>
      prospect.committedTeamId === null && needs.canAcceptByPosition.get(prospect.position),
    ).sort((left, right) => left.nationalRank - right.nationalRank);
    const forecast = policy === 'reachBids' ? null : getRecruitingBidForecast(state, context, team.id);

    const allocations: Record<number, number> = {};
    const fundedPositions = new Set<string>();
    let funded = 0;
    for (const prospect of prospects) {
      if (funded === limit) break;
      const { id, position } = prospect;
      if (!board.has(id) && board.size >= boardLimit) continue;
      if (forecast) {
        if (!needs.positions[position]?.softDeficit || fundedPositions.has(position)) continue;
        if ((forecast.userAllocations[id] ?? 0) >= cap) continue;

        const prior = prospect.interest.find(entry => entry.teamId === team.id);
        const fit = prior?.fit ?? calculateTeamFit(prospect, team, context);
        const interest = prior ? getRecruitingInterestTotal(prior) : calculateInitialInterest(fit);
        const rivalInterest = forecast.rivalsByProspect.get(id)?.[0]?.projectedInterest ?? 0;
        if (roundRecruitingValue(interest + calculateInterestGain(cap, fit)) <= rivalInterest) continue;
      }
      board.add(id);
      fundedPositions.add(position);
      allocations[id] = cap;
      bidsByProspect.add(id);
      funded++;
    }
    if (!funded) return;
    targetAdds += board.size - teamState.board.length;
    pointEdits += funded;
    pointsAssigned += Object.values(allocations).reduce((total, points) => total + points, 0);
    manualWeeks++;
    return { teamId: team.id, board: [...board], allocations };
  });

  const signedTargets = result.state.prospects.filter(prospect =>
    prospect.committedTeamId === team.id && bidsByProspect.has(prospect.id),
  );
  return {
    state: result.state, targetAdds, pointEdits, pointsAssigned, manualWeeks,
    targetsSigned: signedTargets.length,
    extraTargetsSigned: signedTargets.filter(prospect => !aiSignedIds.has(prospect.id)).length,
  };
};

const summarizeClass = (
  state: RecruitingSimulationState,
  context: RecruitingContext,
  teams: Team[],
  teamId: number,
) => {
  const { userTeam } = buildRecruitingResults(teams, state.prospects, teamId);
  const { teamsById, prospectsById } = indexRecruitingState(state);
  const needs = getRecruitingTeamNeeds(teamsById.get(teamId)!, context, prospectsById);
  return {
    classScore: userTeam?.classScore ?? 0,
    classRank: userTeam?.rank ?? null,
    signed: userTeam?.totalRecruits ?? 0,
    fiveStars: userTeam?.starCounts.five ?? 0,
    fourStars: userTeam?.starCounts.four ?? 0,
    top500: userTeam?.recruits.filter(prospect => prospect.rank <= 500).length ?? 0,
    depthOpeningsLeft: Object.values(needs.positions).reduce(
      (total, need) => total + need.softDeficit, 0,
    ),
  };
};

const summarizeRoster = (
  state: RecruitingSimulationState,
  sourcePlayers: PlayerRecord[],
  names: NamesData,
  sourceTeam: Team,
) => {
  const team = { ...sourceTeam };
  const recruits = buildCommittedFreshmen({
    prospects: state.prospects,
    existingPlayers: sourcePlayers,
    nextPlayerId: undefined,
    acquisitionYear: state.year,
  });
  const teamRecruits = recruits.players.filter(player => player.teamId === team.id);
  const roster = [
    ...sourcePlayers.filter(player => player.teamId === team.id).map(player => ({ ...player })),
    ...teamRecruits,
  ];
  const walkOns = generateWalkOns({
    teams: [team], players: roster, names, year: state.year, seed: state.seed,
    nextPlayerId: recruits.nextPlayerId,
  });
  roster.push(...walkOns.players);
  const cuts = recommendRosterCuts({
    players: roster, teamId: team.id, year: state.year, seed: state.seed, selectedCutIds: [],
  });
  applyRosterCutIds(roster, cuts.map(player => player.id));
  assertFinalRosters([team], roster);
  setStarters([team], roster);
  recalculateTeamStrengths([team], roster);
  const starters = roster.filter(player => player.starter && player.pos !== 'k' && player.pos !== 'p');
  const rosterIds = new Set(roster.map(player => player.id));
  const classIds = new Set(teamRecruits.map(player => player.id));
  return {
    rosterRating: team.rating,
    starterRatingTotal: starters.reduce((total, player) => total + player.rating, 0),
    recruitsKept: teamRecruits.filter(player => rosterIds.has(player.id)).length,
    recruitsStarting: starters.filter(player => classIds.has(player.id)).length,
    cuts: cuts.length,
    walkOns: walkOns.players.length,
  };
};

export const runRecruitingEffortEvaluation = ({
  league,
  players: sourcePlayers,
  names,
  states,
  seed,
  seedCount,
  startYear,
  tiers,
  teamName,
  redshirtPolicy,
  redshirtQuarterbackTeamId,
  recruitStarCounts = RECRUIT_STAR_COUNTS,
}: Pick<EvaluateRunInput, 'league' | 'players' | 'names' | 'states' | 'seed' |
  'startYear' | 'redshirtPolicy' | 'redshirtQuarterbackTeamId' | 'recruitStarCounts'> & {
    seedCount: number;
    tiers: number[];
    teamName?: string;
  }) => {
  const players = structuredClone(sourcePlayers);
  if (redshirtPolicy && redshirtQuarterbackTeamId !== undefined) {
    startSeniorQuarterback(players, redshirtQuarterbackTeamId, redshirtPolicy);
  }
  applyProgression(players, startYear - 1, player =>
    Boolean(redshirtPolicy && canRedshirt(player, redshirtPolicy)),
  );
  const context = buildRecruitingContext(league.teams, players);
  const selectedTeam = league.teams.find(team => team.name === teamName);
  if (teamName && !selectedTeam) throw new Error(`Unknown program: ${teamName}.`);
  const evaluatedTiers = selectedTeam ? [selectedTeam.prestige] : tiers;
  const cases = Array.from({ length: seedCount }, (_, index) => {
    const random = createSeededRandom(seed).fork(`effort:${index}`);
    const yearSeed = random.fork('prospects').int(0, 0xffff_ffff);
    const initial: RecruitingSimulationState = {
      year: startYear,
      round: 1,
      status: 'active',
      seed: yearSeed,
      prospects: generateProspectPool({
        teams: league.teams, returningPlayers: players, names, states,
        year: startYear, seed: yearSeed, starCounts: recruitStarCounts,
      }),
      teams: createTeamRecruitingStates(league.teams, context),
    };
    const delegated = runRecruitingCycle(initial, context).state;
    const classScores = buildRecruitingResults(league.teams, delegated.prospects, league.teams[0].id);
    const peerScoresByTier = new Map(evaluatedTiers.map(tier => {
      const peers = league.teams.filter(team => team.prestige === tier);
      const scores = classScores.teamRankings.filter(entry => peers.some(team => team.id === entry.teamId));
      return [tier, mean(scores.map(entry => entry.classScore))];
    }));
    return evaluatedTiers.map(tier => {
      const peers = league.teams.filter(team => team.prestige === tier);
      if (!peers.length) throw new Error(`No teams have prestige ${tier}.`);
      const team = selectedTeam ?? peers[random.fork(`tier:${tier}`).int(0, peers.length - 1)];
      const delegatedClass = {
        ...summarizeClass(delegated, context, league.teams, team.id),
        ...summarizeRoster(delegated, players, names, team),
      };
      const aiSignedIds = new Set(delegated.teams.find(entry => entry.teamId === team.id)!.commitmentIds);
      const summarizeResult = (state: RecruitingSimulationState) => {
        const result = summarizeClass(state, context, league.teams, team.id);
        const roster = summarizeRoster(state, players, names, team);
        return {
          ...result,
          ...roster,
          scoreGain: round(result.classScore - delegatedClass.classScore, 1),
          starterRatingGain: roster.starterRatingTotal - delegatedClass.starterRatingTotal,
          rosterRatingGain: roster.rosterRating - delegatedClass.rosterRating,
        };
      };
      const evaluatePolicy = (policy: ManualPolicy) => {
        const { state, ...inputs } = runPolicy(initial, context, team, policy, aiSignedIds);
        return { ...summarizeResult(state), ...inputs };
      };
      return {
        yearSeed,
        team: team.name,
        tier,
        delegated: delegatedClass,
        prestigePeerScore: peerScoresByTier.get(tier)!,
        reachBids: evaluatePolicy('reachBids'),
        earlyForecastBids: evaluatePolicy('earlyForecastBids'),
        midcycleForecastBids: evaluatePolicy('midcycleForecastBids'),
        splitForecastBids: evaluatePolicy('splitForecastBids'),
        finalWeekForecastBids: evaluatePolicy('finalWeekForecastBids'),
        weeklyForecastBids: evaluatePolicy('weeklyForecastBids'),
      };
    });
  }).flat();

  return {
    seed,
    seedCount,
    byTier: evaluatedTiers.map(tier => {
      const matches = cases.filter(result => result.tier === tier);
      return {
        tier,
        cases: matches.length,
        delegatedScore: round(mean(matches.map(result => result.delegated.classScore)), 1),
        prestigePeerScore: round(mean(matches.map(result => result.prestigePeerScore)), 1),
        ...Object.fromEntries((Object.keys(policyWeeks) as ManualPolicy[]).map(policy => [policy, {
          meanScoreGain: round(mean(matches.map(result => result[policy].scoreGain)), 1),
          betterClasses: matches.filter(result => result[policy].scoreGain > 0).length,
          worseClasses: matches.filter(result => result[policy].scoreGain < 0).length,
          meanStarterRatingGain: round(mean(matches.map(result => result[policy].starterRatingGain)), 1),
          meanDepthOpeningsFilled: round(mean(matches.map(result =>
            result.delegated.depthOpeningsLeft - result[policy].depthOpeningsLeft,
          )), 1),
          meanRosterRatingGain: round(mean(matches.map(result => result[policy].rosterRatingGain)), 2),
          betterStartingLineups: matches.filter(result => result[policy].starterRatingGain > 0).length,
          worseStartingLineups: matches.filter(result => result[policy].starterRatingGain < 0).length,
          meanManualWeeks: round(mean(matches.map(result => result[policy].manualWeeks)), 1),
          meanPointEdits: round(mean(matches.map(result => result[policy].pointEdits)), 1),
          meanPointsAssigned: round(mean(matches.map(result => result[policy].pointsAssigned)), 1),
          meanTargetsSigned: round(mean(matches.map(result => result[policy].targetsSigned)), 1),
          meanExtraTargetsSigned: round(mean(matches.map(result => result[policy].extraTargetsSigned)), 1),
          meanFiveStars: round(mean(matches.map(result => result[policy].fiveStars)), 2),
        }])),
      };
    }),
    cases,
  };
};
