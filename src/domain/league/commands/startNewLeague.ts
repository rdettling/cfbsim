import {
  clearBaseDataCache,
  getSeasonIndex,
} from '../../../db/baseData';
import { commitNewLeague } from '../../../db/newLeagueRepo';
import type { Info, SeasonSettings } from '../../../types/domain';
import type {
  LeagueState,
  StartNewLeagueInput,
} from '../../../types/league';
import {
  NewLeagueConfigurationError,
} from '../../../types/league';
import { buildTeamsAndConferences } from '../../baseData';
import { prepareInitialRosters } from '../../rosterBootstrap';
import { buildInitialRosterOrigins } from '../../playerOrigins';
import { getLastWeekByPlayoffTeams } from '../postseason';
import { getCfpScheduleOptions } from '../utils/cfpQualification';
import { getPlayoffAlignmentIssue, getPlayoffConfigurationIssue } from '../utils/playoffConfiguration';
import { initializeNonConScheduling } from '../seasonReset';
import {
  applyResolvedConferenceAlignment,
  resolveConferencePlan,
} from '../../conferencePlan';
import {
  assertCompleteSchedule,
  buildFullScheduleFromExisting,
} from '../../schedule/planner';
import { VALIDATION_SCHEDULE_SEED } from '../../schedule/constants';
import {
  buildAcceptedRivalryGames,
} from '../../rivalryScheduling';

const validateBasicInput = (input: StartNewLeagueInput) => {
  if (!input.year.trim()) {
    throw new NewLeagueConfigurationError('Choose a season.');
  }
  if (!input.teamName.trim()) {
    throw new NewLeagueConfigurationError('Choose a team.');
  }
  if (
    input.conferenceSetup.mode !== 'historical' &&
    input.conferenceSetup.mode !== 'custom'
  ) {
    throw new NewLeagueConfigurationError(
      'Choose era-accurate or custom conference alignment.',
    );
  }
  const issue = getPlayoffConfigurationIssue(input.playoff);
  if (issue) throw new NewLeagueConfigurationError(issue);
};

export const startNewLeague = async (
  input: StartNewLeagueInput,
): Promise<void> => {
  validateBasicInput(input);
  await clearBaseDataCache();

  const yearsIndex = await getSeasonIndex();
  if (!yearsIndex.years.includes(input.year)) {
    throw new NewLeagueConfigurationError(
      `The ${input.year} season is not supported.`,
    );
  }

  const year = input.year;
  const { teams, conferences } = await buildTeamsAndConferences(year);
  if (input.conferenceSetup.mode === 'custom') {
    const resolved = resolveConferencePlan(
      teams,
      conferences,
      input.conferenceSetup.plan,
    );
    if (resolved.issues.length) {
      throw new NewLeagueConfigurationError(resolved.issues[0].message);
    }
    applyResolvedConferenceAlignment(teams, conferences, resolved);
  }
  const userTeam = teams.find(team => team.name === input.teamName);
  if (!userTeam) {
    throw new NewLeagueConfigurationError(
      `${input.teamName} is not available in the ${year} season.`,
    );
  }

  const startYear = Number(year);
  if (!Number.isInteger(startYear)) {
    throw new NewLeagueConfigurationError(`The ${year} season is invalid.`);
  }

  const { playoff } = input;
  const alignmentIssue = getPlayoffAlignmentIssue(playoff, teams);
  if (alignmentIssue) throw new NewLeagueConfigurationError(alignmentIssue);

  const info: Info = {
    currentWeek: 1,
    lastRankingsWeek: 0,
    currentYear: startYear,
    startYear,
    stage: 'set_starters',
    team: userTeam.name,
    lastWeek: getLastWeekByPlayoffTeams(playoff.teams),
  };

  const seasonSettings: SeasonSettings = {
    conferencePolicy: input.conferenceSetup.mode === 'custom' ? 'current' : 'historical',
    playoff,
  };

  const league: LeagueState = {
    info,
    teams,
    conferences,
    pending_rivalries: [],
    declinedRivalries: [],
    rivalryHostSeeds: {},
    lineupOrder: {},
    scheduleBuilt: false,
    simInitialized: false,
    seasonSettings,
    nextSeason: { ...structuredClone(seasonSettings), postseasonPolicy: 'historical' },
    playoff: { seeds: [] },
    resumeSnapshot: null,
    rosterProgression: null,
    idCounters: {
      game: 1,
      player: 1,
    },
  };

  const players = await prepareInitialRosters(league);
  const playerOrigins = buildInitialRosterOrigins(players, startYear);

  const { gamesToSave, rivalryResolution } =
    await initializeNonConScheduling(league);
  if (input.conferenceSetup.mode === 'custom' || playoff.teams === 24) {
    const validationTeams = structuredClone(league.teams);
    const validationUserTeam = validationTeams.find(team => team.name === userTeam.name);
    if (!validationUserTeam) {
      throw new NewLeagueConfigurationError('The selected program is unavailable.');
    }
    try {
      const { fullGames } = buildFullScheduleFromExisting(
        validationUserTeam,
        validationTeams,
        gamesToSave,
        {
          year: startYear,
          seed: VALIDATION_SCHEDULE_SEED,
          requireComplete: true,
          ...getCfpScheduleOptions(league),
          requiredGames: buildAcceptedRivalryGames(
            rivalryResolution,
            validationTeams,
          ),
        },
      );
      assertCompleteSchedule(validationTeams, fullGames);
    } catch (error) {
      throw new NewLeagueConfigurationError(
        error instanceof Error
          ? error.message
          : 'The custom alignment cannot produce a complete schedule.',
      );
    }
  }
  await commitNewLeague({
    league,
    players,
    games: gamesToSave,
    playerOrigins,
  });
};
