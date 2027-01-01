import { getOffseasonStageAccess } from '../../../constants/stages';
import { HistoricalDataError } from '../../../types/league';
import { resolveHistoricalData } from '../historicalData';
import { loadLeagueOrThrow } from '../leagueStore';
import { buildNextSeasonPreview } from '../nextSeasonPreview';
import { buildLeagueNavigationEnvelope } from './navigationEnvelope';

export const loadRealignment = async () => {
  const league = await loadLeagueOrThrow();
  const envelope = buildLeagueNavigationEnvelope(league);
  const access = getOffseasonStageAccess(league.info.stage, 'realignment');

  if (access !== 'current') {
    return {
      ...envelope,
      access,
      configuration: null,
      previousPlayoffTeams: null,
      preview: null,
      previewError: null,
      applied: access === 'review' ? {
        year: league.info.currentYear,
        playoff: league.seasonSettings.playoff,
        conferencePolicy: league.seasonSettings.conferencePolicy,
        conferences: league.conferences.map(conference => ({
          name: conference.confName,
          games: conference.confGames,
          teams: conference.teams.map(team => team.name).sort((a, b) => a.localeCompare(b)),
        })).sort((a, b) => a.name.localeCompare(b.name)),
      } : null,
    };
  }

  let preview = null;
  let previewError: string | null = null;

  try {
    const resolved = await resolveHistoricalData(
      league.info.currentYear + 1,
      league.info.startYear,
    );
    preview = buildNextSeasonPreview(league, resolved);
  } catch (error) {
    if (error instanceof HistoricalDataError) {
      previewError = error.message;
    } else {
      throw error;
    }
  }

  return {
    ...envelope,
    access,
    configuration: league.nextSeason,
    previousPlayoffTeams: league.seasonSettings.playoff.teams,
    preview,
    previewError,
    applied: null,
  };
};
