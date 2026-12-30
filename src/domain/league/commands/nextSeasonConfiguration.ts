import { getPlayoffAlignmentIssue, getPlayoffConfigurationIssue } from '../utils/playoffConfiguration';
import { getDb } from '../../../db/db';
import type {
  NextSeasonConfiguration,
} from '../../../types/domain';
import {
  NextSeasonConfigurationError,
  OffseasonStageMismatchError,
} from '../../../types/league';
import { assertCurrentLeagueState } from '../../../db/leagueStateValidation';

export const validateNextSeasonConfiguration = (
  configuration: NextSeasonConfiguration,
): NextSeasonConfiguration => {
  if (
    configuration.conferencePolicy !== 'historical' &&
    configuration.conferencePolicy !== 'current'
  ) {
    throw new NextSeasonConfigurationError(
      'Choose either historical or current conference alignment.',
    );
  }
  if (
    configuration.postseasonPolicy !== 'historical' &&
    configuration.postseasonPolicy !== 'custom'
  ) {
    throw new NextSeasonConfigurationError(
      'Choose either historical or custom postseason format.',
    );
  }
  const issue = getPlayoffConfigurationIssue(configuration.playoff);
  if (issue) throw new NextSeasonConfigurationError(issue);
  return configuration;
};

export const updateNextSeasonConfiguration = async (
  patch: Partial<NextSeasonConfiguration>,
): Promise<NextSeasonConfiguration> => {
  const db = await getDb();
  const tx = db.transaction('league', 'readwrite');

  try {
    const record = await tx.objectStore('league').get('current');
    if (!record) {
      throw new Error('No league found. Start a new game from the Home page.');
    }
    assertCurrentLeagueState(record.value);
    const league = record.value;
    if (league.info.stage !== 'realignment') {
      throw new OffseasonStageMismatchError(
        'realignment',
        league.info.stage,
      );
    }

    const configuration = validateNextSeasonConfiguration({
      ...league.nextSeason,
      ...patch,
    });
    if (configuration.postseasonPolicy === 'custom' && configuration.conferencePolicy === 'current') {
      const issue = getPlayoffAlignmentIssue(configuration.playoff, league.teams);
      if (issue) throw new NextSeasonConfigurationError(issue);
    }
    league.nextSeason = configuration;
    assertCurrentLeagueState(league);
    await tx.objectStore('league').put({ key: 'current', value: league });
    await tx.done;
    return configuration;
  } catch (error) {
    try {
      tx.abort();
    } catch {
      // The transaction may already be closed.
    }
    try {
      await tx.done;
    } catch {
      // An explicit abort rejects transaction completion.
    }
    throw error;
  }
};
