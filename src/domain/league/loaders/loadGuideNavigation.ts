import { loadLeagueOptional } from '../leagueStore';
import { buildLeagueNavigationEnvelope } from './navigationEnvelope';

export const loadGuideNavigation = async () => {
  const league = await loadLeagueOptional();
  return league ? buildLeagueNavigationEnvelope(league) : null;
};
