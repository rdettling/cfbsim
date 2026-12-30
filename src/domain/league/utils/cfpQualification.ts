import type { LeagueState } from '../../../types/league';
import type { Team } from '../../../types/domain';

export const CFP_CHAMPION_CONFERENCES = ['ACC', 'Big Ten', 'Big 12', 'SEC'];
const CFP_GROUP_OF_SIX = ['American', 'CUSA', 'MAC', 'MWC', 'Pac-12', 'Sun Belt'];
export const CFP_AUTOBIDS = CFP_CHAMPION_CONFERENCES.length + 1;

export const isCfpGroupOfSixTeam = (team: Pick<Team, 'conference'>) =>
  CFP_GROUP_OF_SIX.includes(team.conference);

export const getCfpAlignmentIssue = (teams: readonly Pick<Team, 'conference'>[]) => {
  if (teams.length < 24) return 'The 24-team CFP requires at least 24 active teams.';
  const missing = CFP_CHAMPION_CONFERENCES.filter(conference =>
    teams.filter(team => team.conference === conference).length < 2,
  );
  if (missing.length) {
    return `The 24-team CFP requires at least two teams in each automatic-bid conference: ${missing.join(', ')}.`;
  }
  if (!teams.some(isCfpGroupOfSixTeam)) {
    return 'The 24-team CFP requires a team from the American, Conference USA, MAC, Mountain West, Pac-12, or Sun Belt.';
  }
  return null;
};

export const CFP_QUALIFYING_GAMES = 10;

export const hasCfpScheduleStandard = (team: Team) =>
  CFP_CHAMPION_CONFERENCES.includes(team.conference) || isCfpGroupOfSixTeam(team);

export const countsTowardCfpSchedule = (team: Team, opponent: Team, year: number) => {
  if (team.conference === opponent.conference || opponent.name === 'Notre Dame') return true;
  if (CFP_CHAMPION_CONFERENCES.includes(team.conference)) {
    return CFP_CHAMPION_CONFERENCES.includes(opponent.conference) ||
      (year === 2027 && ['Oregon State', 'Washington State'].includes(opponent.name));
  }
  return isCfpGroupOfSixTeam(opponent) || CFP_CHAMPION_CONFERENCES.includes(opponent.conference) ||
    opponent.conference === 'Independent';
};

export const isArmyNavy = (teamA: Team, teamB: Team) =>
  (teamA.name === 'Army' && teamB.name === 'Navy') ||
  (teamA.name === 'Navy' && teamB.name === 'Army');

export const getCfpScheduleOptions = ({ info, seasonSettings }: Pick<LeagueState, 'info' | 'seasonSettings'>) => ({
  qualifyingSchedule: seasonSettings.playoff.selection.type === 'official-cfp',
  reserveArmyNavy: seasonSettings.playoff.teams === 24,
  clemsonEightGames: info.currentYear === 2027 && seasonSettings.conferencePolicy === 'historical',
});
