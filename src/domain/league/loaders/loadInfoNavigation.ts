import { loadLeagueOptional } from '../leagueStore';
import { buildLeagueNavigationEnvelope } from './navigationEnvelope';

export const loadInfoNavigation = async () => {
  const league = await loadLeagueOptional();
  return league ? buildLeagueNavigationEnvelope(league) : null;
};
