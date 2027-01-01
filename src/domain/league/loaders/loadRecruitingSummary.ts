import { loadRecruitingLifecycleSnapshot } from '../../../db/recruitingRepo';
import { getOffseasonStageAccess } from '../../../constants/stages';
import type { RecruitingResults } from '../../../types/recruiting';
import {
  requireFinalizedRecruitingState,
} from '../utils/recruitingLifecycleState';
import { buildRecruitingResults } from '../recruitingResults';
import { buildLeagueNavigationEnvelope } from './navigationEnvelope';

const EMPTY_RESULTS: RecruitingResults = {
  teamRankings: [],
  playerRankings: [],
  positions: [],
  userTeam: null,
  summary: {
    totalRecruits: 0,
  },
};

export const loadRecruitingSummary = async () => {
  const { league, recruiting } =
    await loadRecruitingLifecycleSnapshot();

  const envelope = buildLeagueNavigationEnvelope(league);
  const { team } = envelope;

  const access = getOffseasonStageAccess(league.info.stage, 'recruiting_summary');
  if (access !== 'current' && access !== 'review') {
    return {
      ...envelope,
      access,
      ...structuredClone(EMPTY_RESULTS),
    };
  }

  const finalizedRecruiting = requireFinalizedRecruitingState(
    recruiting,
    league.info.currentYear,
  );
  return {
    ...envelope,
    access,
    ...buildRecruitingResults(
      league.teams,
      finalizedRecruiting.prospects,
      team.id,
    ),
  };
};
