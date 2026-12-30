import type {
  ConferenceChange,
  NextSeasonPreview,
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

  return {
    dataSource: resolved.dataSource,
    historicalPostseason: resolved.yearData.playoff,
    conferenceChanges,
  };
};
