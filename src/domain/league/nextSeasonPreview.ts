import type {
  ConferenceChange,
  NextSeasonPreview,
  PlayoffTeamCount,
} from '../../types/domain';
import type { LeagueState } from '../../types/league';
import type { ResolvedHistoricalData } from './historicalData';

export const buildNextSeasonPreview = (
  league: LeagueState,
  resolved: ResolvedHistoricalData,
): NextSeasonPreview => {
  const assignments = new Map<string, string>();
  Object.entries(resolved.yearData.conferences).forEach(
    ([conferenceName, conference]) => {
      conference.teams.forEach(teamName => {
        assignments.set(teamName, conferenceName);
      });
    },
  );
  resolved.yearData.independents.forEach(teamName => {
    assignments.set(teamName, 'Independent');
  });

  const currentConferences = new Map(
    league.teams.map(team => [
      team.name,
      team.conference,
    ]),
  );
  const teamNames = new Set([
    ...currentConferences.keys(),
    ...assignments.keys(),
  ]);
  const conferenceChanges: ConferenceChange[] = [];
  teamNames.forEach(teamName => {
    const fromConference = currentConferences.get(teamName) ?? 'FCS';
    const toConference = assignments.get(teamName);
    if (toConference && fromConference !== toConference) {
      conferenceChanges.push({
        teamName,
        fromConference,
        toConference,
      });
    }
  });
  conferenceChanges.sort((a, b) => a.teamName.localeCompare(b.teamName));

  const historicalTeams =
    resolved.yearData.playoff.teams as PlayoffTeamCount;
  const historicalAutobids =
    historicalTeams === 12
      ? resolved.yearData.playoff.conf_champ_autobids
      : 0;
  const historicalTopSeeds =
    historicalTeams === 12
      ? resolved.yearData.playoff.conf_champ_top_4
      : false;

  return {
    dataSource: resolved.dataSource,
    historicalPostseason: {
      playoffTeams: historicalTeams,
      playoffAutobids: historicalAutobids,
      conferenceChampionsReceiveTopSeeds: historicalTopSeeds,
    },
    conferenceChanges,
  };
};
