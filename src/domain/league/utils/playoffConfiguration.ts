import type { PlayoffConfiguration, PlayoffTeamCount, Team } from '../../../types/domain';
import { isPlayoffTeamCount } from '../postseason';
import { CFP_AUTOBIDS, CFP_CHAMPION_CONFERENCES, getCfpAlignmentIssue } from './cfpQualification';

export const getPlayoffByeCount = (teams: PlayoffTeamCount) => teams === 24 ? 8 : teams === 12 ? 4 : 0;

export const getPlayoffAutobidCount = ({ selection }: PlayoffConfiguration) => {
  if (selection.type === 'official-cfp') return CFP_AUTOBIDS;
  return selection.type === 'conference-champions' ? selection.autobids : 0;
};

export const getChampionSeedCount = ({ seeding }: PlayoffConfiguration) =>
  seeding.type === 'champions-first' ? seeding.count : 0;

export const getGuaranteedChampionBids = (playoff: PlayoffConfiguration) =>
  playoff.selection.type === 'official-cfp' ? CFP_CHAMPION_CONFERENCES.length : getPlayoffAutobidCount(playoff);

export const getMaximumChampionBids = (teams: PlayoffTeamCount) =>
  teams === 12 ? 10 : teams === 24 ? 24 : 0;

export const createDefaultPlayoff = (teams: PlayoffTeamCount): PlayoffConfiguration => ({
  teams,
  selection: teams === 24 ? { type: 'official-cfp' }
    : teams === 12 ? { type: 'conference-champions', autobids: 5 }
      : { type: 'at-large' },
  seeding: { type: 'straight' },
});

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};

const exact = (value: Record<string, unknown>, ...keys: string[]) =>
  Object.keys(value).length === keys.length && keys.every(key => Object.prototype.hasOwnProperty.call(value, key));

export const getPlayoffConfigurationIssue = (input: unknown): string | null => {
  const playoff = record(input);
  if (!isPlayoffTeamCount(playoff.teams)) return 'The playoff must contain 2, 4, 12, or 24 teams.';
  if (!exact(playoff, 'teams', 'selection', 'seeding')) return 'The playoff requires teams, selection, and seeding.';
  const selection = record(playoff.selection);
  const seeding = record(playoff.seeding);
  const maxBids = getMaximumChampionBids(playoff.teams);
  let guaranteedChampions = 0;
  if (selection.type === 'official-cfp' && exact(selection, 'type') && playoff.teams === 24) {
    guaranteedChampions = CFP_CHAMPION_CONFERENCES.length;
  } else if (selection.type === 'conference-champions' && exact(selection, 'type', 'autobids') && maxBids > 0) {
    if (typeof selection.autobids !== 'number' || !Number.isInteger(selection.autobids) ||
        selection.autobids < 1 || selection.autobids > maxBids) {
      return `Choose between 1 and ${maxBids} conference champion automatic bids.`;
    }
    guaranteedChampions = selection.autobids;
  } else if (selection.type !== 'at-large' || !exact(selection, 'type')) {
    return 'The playoff selection rule is invalid for this field size.';
  }
  if (seeding.type === 'straight' && exact(seeding, 'type')) return null;
  const limit = Math.min(getPlayoffByeCount(playoff.teams), guaranteedChampions);
  if (seeding.type !== 'champions-first' || !exact(seeding, 'type', 'count') ||
      typeof seeding.count !== 'number' || !Number.isInteger(seeding.count) ||
      seeding.count < 1 || seeding.count > limit) {
    return 'Champion-priority seeds cannot exceed the available byes or guaranteed champion bids.';
  }
  return null;
};

export const isPlayoffConfiguration = (value: unknown): value is PlayoffConfiguration =>
  getPlayoffConfigurationIssue(value) === null;

export const getPlayoffAlignmentIssue = (
  playoff: PlayoffConfiguration,
  teams: readonly Pick<Team, 'conference'>[],
) => {
  if (playoff.selection.type === 'official-cfp') return getCfpAlignmentIssue(teams);
  if (playoff.teams === 24 && teams.length < 24) return 'The 24-team playoff requires at least 24 active teams.';
  if (playoff.selection.type === 'conference-champions') {
    const counts = new Map<string, number>();
    for (const { conference } of teams) {
      if (conference !== 'Independent') counts.set(conference, (counts.get(conference) ?? 0) + 1);
    }
    const eligible = [...counts.values()].filter(count => count >= 2).length;
    if (playoff.selection.autobids > eligible) return `Automatic bids cannot exceed the ${eligible} eligible conferences.`;
  }
  return null;
};
