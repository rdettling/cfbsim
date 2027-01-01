import type {
  AiRecruitingSnapshot,
  RecruitingSimulationState,
} from '../../types/recruiting';
import { getRecruitingTeamNeeds } from './capacity';
import { AI_RECRUITING, RECRUITING } from './config';
import type { RecruitingContext } from './context';
import { calculateTeamFit } from './fit';
import { getMaxProspectAllocation, getRecruitingBoardLimit, roundRecruitingValue } from './rules';

export type AiRecruitingFitLookup = Map<number, Map<number, number>>;

export const buildAiRecruitingFitLookup = (
  state: RecruitingSimulationState,
  context: RecruitingContext,
): AiRecruitingFitLookup =>
  new Map(
    state.teams.map(teamState => {
      const team = context.teamsById.get(teamState.teamId);
      if (!team) {
        throw new Error(
          `Recruiting context is missing team ${teamState.teamId}.`,
        );
      }
      return [
        teamState.teamId,
        new Map(
          state.prospects.map(prospect => [
            prospect.id,
            calculateTeamFit(prospect, team, context),
          ]),
        ),
      ];
    }),
  );

export const buildAiRecruitingSnapshot = (
  state: RecruitingSimulationState,
  context: RecruitingContext,
  fitLookup: AiRecruitingFitLookup = buildAiRecruitingFitLookup(
    state,
    context,
  ),
): AiRecruitingSnapshot => {
  const sourceProspectsById = new Map(
    state.prospects.map(prospect => [prospect.id, prospect]),
  );
  const prospects = [...state.prospects]
    .sort((left, right) => left.id - right.id)
    .map(prospect => ({
      id: prospect.id,
      nationalRank: prospect.nationalRank,
      position: prospect.position,
      stars: prospect.stars,
      preferenceWeights: { ...prospect.preferenceWeights },
      committedTeamId: prospect.committedTeamId,
      // Board edits can create entries before any points are submitted.
      interest: prospect.interest
        .filter(entry => entry.lifetimePoints > 0)
        .sort((left, right) => left.teamId - right.teamId)
        .map(entry => ({
          teamId: entry.teamId,
          totalInterest: roundRecruitingValue(
            entry.initial + entry.earned,
          ),
          lifetimePoints: entry.lifetimePoints,
        })),
    }));

  const teams = [...state.teams]
    .sort((left, right) => left.teamId - right.teamId)
    .map(teamState => {
      const {
        positions,
        canAcceptByPosition,
        remainingBaseSlots,
        remainingMaximumSlots,
      } = getRecruitingTeamNeeds(teamState, context, sourceProspectsById);
      const remainingTargetSlots = Math.min(
        remainingMaximumSlots,
        Math.max(
          0,
          teamState.baseSigningCapacity +
            AI_RECRUITING.targetOversignings -
            teamState.commitmentIds.length,
        ),
      );
      const fits = fitLookup.get(teamState.teamId);
      if (!fits) {
        throw new Error(
          `Recruiting fit lookup is missing team ${teamState.teamId}.`,
        );
      }
      return {
        teamId: teamState.teamId,
        pointBudget: teamState.pointBudget,
        perProspectCap: getMaxProspectAllocation(teamState.pointBudget),
        boardLimit: getRecruitingBoardLimit(teamState.oversignCapacity),
        board: [...teamState.board],
        commitmentIds: [...teamState.commitmentIds],
        remainingBaseSlots,
        remainingTargetSlots,
        remainingMaximumSlots,
        positions,
        prospectFits: prospects.map(prospect => {
          const fit = fits.get(prospect.id);
          if (fit === undefined) {
            throw new Error(
              `Recruiting fit lookup is missing prospect ${prospect.id} for team ${teamState.teamId}.`,
            );
          }
          return {
            prospectId: prospect.id,
            fit,
            canAccept:
              prospect.committedTeamId === null &&
              (canAcceptByPosition.get(prospect.position) ?? false),
          };
        }),
      };
    });

  return {
    year: state.year,
    remainingRounds: RECRUITING.rounds + 1 - state.round,
    seed: state.seed,
    prospects,
    teams,
  };
};
