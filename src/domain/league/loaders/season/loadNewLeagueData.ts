import { getSeasonIndex } from '../../../../db/baseData';
import { buildPreviewData } from '../../../baseData';
import {
  NewLeagueConfigurationError,
  type NewLeagueData,
} from '../../../../types/league';

const DEFAULT_START_YEAR = '2026';

export const loadNewLeagueData = async (year?: string): Promise<NewLeagueData> => {
  const yearsIndex = await getSeasonIndex();
  const years = Array.isArray(yearsIndex.years)
    ? yearsIndex.years.filter(
        candidate => typeof candidate === 'string' && candidate.length > 0,
      )
    : [];
  const defaultYear = years.includes(DEFAULT_START_YEAR) ? DEFAULT_START_YEAR : years[0];
  const selectedYear = year || defaultYear || null;
  if (year && !years.includes(year)) {
    throw new NewLeagueConfigurationError(`The ${year} season is not supported.`);
  }
  const preview = selectedYear ? await buildPreviewData(selectedYear) : null;

  return { years, preview, selectedYear };
};
