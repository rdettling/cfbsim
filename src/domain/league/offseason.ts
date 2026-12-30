import { NextSeasonConfigurationError, type LeagueState } from '../../types/league';
import type {
  Conference,
  Team,
} from '../../types/domain';
import type { SeasonData, TeamsData, ConferencesData } from '../../types/baseData';
import {
  getConferencesData,
  getHistoryData,
  getPrestigeConfig,
  getTeamsData,
} from '../../db/baseData';
import { getLastWeekByPlayoffTeams } from './postseason';
import { planLeagueSchedule } from './seasonInitialization';
import { VALIDATION_SCHEDULE_SEED } from '../schedule/constants';
import { getPlayoffAlignmentIssue } from './utils/playoffConfiguration';
import { calculateStartingPrestiges } from './prestige';
import {
  resolveHistoricalData,
  type ResolvedHistoricalData,
} from './historicalData';

const applyRealignment = (
  league: LeagueState,
  yearData: SeasonData,
  teamsData: TeamsData,
  conferencesData: ConferencesData,
  startingPrestiges: Readonly<Record<string, number>>,
) => {
  if (league.seasonSettings.conferencePolicy === 'current') return [];

  const teamsByName = new Map(league.teams.map(team => [team.name, team]));
  const conferencesByName = new Map(league.conferences.map(conf => [conf.confName, conf]));
  const assignedTeams = new Set<string>();
  const addedTeams: Team[] = [];

  let nextTeamId = league.teams.reduce((max, team) => Math.max(max, team.id), 0) + 1;
  let nextConfId = league.conferences.reduce((max, conf) => Math.max(max, conf.id), 0) + 1;

  const ensureTeam = (teamName: string, prestige: number, confName: string, confGames: number) => {
    const existing = teamsByName.get(teamName);
    const meta = teamsData.teams?.[teamName];
    if (existing) {
      existing.conference = confName;
      existing.confName = confName;
      existing.confLimit = confGames;
      existing.nonConfLimit = 12 - confGames;
      if (meta) {
        existing.city = meta.city;
        existing.state = meta.state;
        existing.stadium = meta.stadium;
      }
      return existing;
    }

    if (!meta) throw new Error(`Team metadata for ${teamName} is unavailable.`);
    if (!Number.isInteger(prestige)) {
      throw new Error(`Starting Prestige for ${teamName} is unavailable.`);
    }

    const team: Team = {
      id: nextTeamId,
      name: teamName,
      abbreviation: meta.abbreviation,
      confGames: 0,
      confLimit: confGames,
      nonConfGames: 0,
      nonConfLimit: 12 - confGames,
      prestige,
      ceiling: meta.ceiling,
      floor: meta.floor,
      mascot: meta.mascot,
      city: meta.city,
      state: meta.state,
      stadium: meta.stadium,
      ranking: league.teams.length + 1,
      offense: 90,
      defense: 90,
      colorPrimary: meta.colorPrimary,
      colorSecondary: meta.colorSecondary,
      conference: confName,
      confName,
      confWins: 0,
      confLosses: 0,
      nonConfWins: 0,
      nonConfLosses: 0,
      rating: 90,
      totalWins: 0,
      totalLosses: 0,
      gamesPlayed: 0,
      record: '0-0 (0-0)',
      movement: 0,
      poll_score: 0,
      wins_over_expectation: 0,
      wins_over_expectation_per_game: 0,
      last_rank: null,
      last_game: null,
      next_game: null,
    };

    nextTeamId += 1;
    league.teams.push(team);
    addedTeams.push(team);
    teamsByName.set(teamName, team);
    return team;
  };

  const conferences: Conference[] = [];

  Object.entries(yearData.conferences).forEach(([confName, confData]) => {
    const confTeams: Team[] = [];
    confData.teams.forEach(teamName => {
      const team = ensureTeam(
        teamName,
        startingPrestiges[teamName],
        confName,
        confData.games,
      );
      confTeams.push(team);
      assignedTeams.add(teamName);
    });

    const existing = conferencesByName.get(confName);
    conferences.push({
      id: existing?.id ?? nextConfId++,
      confName,
      confFullName: conferencesData[confName] ?? confName,
      confGames: confData.games,
      info: existing?.info ?? '',
      championship: null,
      finalStandings: null,
      teams: confTeams,
    });
  });

  const independents = yearData.independents;
  if (independents.length) {
    const confName = 'Independent';
    const confTeams: Team[] = [];
    independents.forEach(teamName => {
      const team = ensureTeam(teamName, startingPrestiges[teamName], confName, 0);
      confTeams.push(team);
      assignedTeams.add(teamName);
    });

    const existing = conferencesByName.get(confName);
    conferences.push({
      id: existing?.id ?? nextConfId++,
      confName,
      confFullName: conferencesData[confName] ?? confName,
      confGames: 0,
      info: existing?.info ?? '',
      championship: null,
      finalStandings: null,
      teams: confTeams,
    });
  }

  const unassignedTeams = league.teams.filter(team => !assignedTeams.has(team.name));
  if (unassignedTeams.length) {
    const grouped: Record<string, Team[]> = {};
    unassignedTeams.forEach(team => {
      const confName = team.conference;
      if (!grouped[confName]) grouped[confName] = [];
      grouped[confName].push(team);
    });

    Object.entries(grouped).forEach(([confName, confTeams]) => {
      const existing = conferences.find(conf => conf.confName === confName);
      if (existing) {
        existing.teams.push(...confTeams);
        return;
      }
      const fallback = conferencesByName.get(confName);
      conferences.push({
        id: fallback?.id ?? nextConfId++,
        confName,
        confFullName: conferencesData[confName] ?? confName,
        confGames: fallback?.confGames ?? 0,
        info: fallback?.info ?? '',
        championship: null,
        finalStandings: null,
        teams: confTeams,
      });
    });
  }

  league.conferences = conferences;
  return addedTeams;
};

export const applyRealignmentAndPlayoff = async (
  league: LeagueState,
  historicalData?: ResolvedHistoricalData,
) => {
  const targetYear = league.info.currentYear + 1;
  const resolved =
    historicalData ??
    (await resolveHistoricalData(targetYear, league.info.startYear));

  const { conferencePolicy, postseasonPolicy, playoff: customPlayoff } = league.nextSeason;
  const playoff = postseasonPolicy === 'historical' ? resolved.yearData.playoff : customPlayoff;
  league.seasonSettings = { conferencePolicy, playoff: structuredClone(playoff) };
  league.info.currentYear = targetYear;
  league.info.currentWeek = 1;

  const [teamsData, conferencesData, historyData, prestigeConfig] = await Promise.all([
    getTeamsData(),
    getConferencesData(),
    getHistoryData(),
    getPrestigeConfig(),
  ]);

  const typedYearData = resolved.yearData;
  const typedTeamsData = teamsData as TeamsData;
  const typedConferencesData = conferencesData as ConferencesData;
  const startingPrestiges = calculateStartingPrestiges({
    year: targetYear,
    teamNames: [
      ...Object.values(typedYearData.conferences)
        .flatMap(conference => conference.teams),
      ...typedYearData.independents,
    ],
    historyData,
    teamsData: typedTeamsData,
    prestigeConfig,
  });

  const addedTeams = applyRealignment(
    league,
    typedYearData,
    typedTeamsData,
    typedConferencesData,
    startingPrestiges,
  );
  league.conferences.forEach(conference => {
    conference.championship = null;
    conference.finalStandings = null;
  });

  const issue = getPlayoffAlignmentIssue(playoff, league.teams);
  if (issue) throw new NextSeasonConfigurationError(issue);
  league.info.lastWeek = getLastWeekByPlayoffTeams(playoff.teams);
  league.playoff = { seeds: [] };
  league.resumeSnapshot = null;
  league.nextSeason = { conferencePolicy, postseasonPolicy, playoff };

  if (playoff.teams === 24) {
    try {
      await planLeagueSchedule(structuredClone(league), [], VALIDATION_SCHEDULE_SEED);
    } catch (error) {
      throw new NextSeasonConfigurationError(
        error instanceof Error ? error.message : 'This alignment cannot produce a 24-team CFP schedule.',
      );
    }
  }
  return addedTeams;
};
