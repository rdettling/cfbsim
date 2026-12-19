import type { LeagueState } from '../../../types/league';

export const requireNonConferenceScheduling = (league: LeagueState) => {
  if (
    league.info.stage !== 'non_conference' ||
    league.scheduleBuilt ||
    league.simInitialized
  ) {
    throw new Error('Preseason scheduling is no longer editable.');
  }
};
