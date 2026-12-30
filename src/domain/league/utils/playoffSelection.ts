import type { Team } from '../../../types/domain';
import type { LeagueState } from '../../../types/league';
import { getChampionSeedCount } from './playoffConfiguration';
import { CFP_CHAMPION_CONFERENCES, isCfpGroupOfSixTeam } from './cfpQualification';

export type PlayoffSelection = {
  order: Team[];
  autobidIds: Set<number>;
};

export const buildPlayoffSelection = (
  league: LeagueState,
  conferenceChampions: Team[],
): PlayoffSelection => {
  const playoff = league.seasonSettings.playoff;
  const { teams, selection } = playoff;
  const ranked = league.teams.slice().sort((a, b) => a.ranking - b.ranking || a.id - b.id);
  const championIds = new Set(conferenceChampions.map(team => team.id));
  const champions = ranked.filter(team => championIds.has(team.id));
  const automatic = selection.type === 'conference-champions'
    ? champions.slice(0, selection.autobids)
    : selection.type === 'official-cfp'
      ? champions.filter(team => CFP_CHAMPION_CONFERENCES.includes(team.conference))
      : [];
  if (selection.type === 'official-cfp') {
    const groupQualifier = ranked.find(isCfpGroupOfSixTeam);
    if (groupQualifier) automatic.push(groupQualifier);
  }

  const autobidIds = new Set(automatic.map(team => team.id));
  const atLarge = ranked.filter(team => !autobidIds.has(team.id)).slice(0, teams - autobidIds.size);
  const fieldIds = new Set([...autobidIds, ...atLarge.map(team => team.id)]);
  const priority = champions.filter(team => autobidIds.has(team.id)).slice(0, getChampionSeedCount(playoff));
  const priorityIds = new Set(priority.map(team => team.id));
  return {
    order: [
      ...priority,
      ...ranked.filter(team => fieldIds.has(team.id) && !priorityIds.has(team.id)),
      ...ranked.filter(team => !fieldIds.has(team.id)),
    ],
    autobidIds,
  };
};
