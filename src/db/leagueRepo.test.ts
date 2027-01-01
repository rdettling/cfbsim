import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildTestLeague, buildTestPlayer, buildTestTeam } from '../test/fixtures';
import type { LeagueState } from '../types/league';
import { getDb } from './db';
import {
  loadLeague,
  loadLeaguePlayersSnapshot,
  requireCurrentRoster,
  saveLeague,
} from './leagueRepo';

const resetDatabase = async () => {
  const db = await getDb();
  const tx = db.transaction(['league', 'players'], 'readwrite');
  await Promise.all([
    tx.objectStore('league').clear(),
    tx.objectStore('players').clear(),
  ]);
  await tx.done;
};

const snapshot = async () => {
  const db = await getDb();
  return {
    league: await db.getAll('league'),
    players: await db.getAll('players'),
  };
};

const addFinalConferenceStandings = (league: LeagueState) => {
  const second = buildTestTeam({
    id: 2,
    name: 'Other State',
    abbreviation: 'OTH',
    ranking: 2,
  });
  league.teams.push(second);
  league.conferences[0].teams.push(second);
  league.conferences[0].championship = 1;
  league.conferences[0].finalStandings = {
    year: league.info.currentYear,
    entries: [
      { teamId: league.teams[0].id, pollRank: 1, resolvedBy: null },
      { teamId: second.id, pollRank: 2, resolvedBy: 'poll_rank' },
    ],
  };
};

describe('current league persistence boundary', () => {
  beforeEach(resetDatabase);

  it('returns null only when the league record is absent', async () => {
    await expect(loadLeague()).resolves.toBeNull();
  });

  it.each([
    {
      name: 'unknown league field',
      mutate: (league: LeagueState) => {
        Object.assign(league, { obsoleteLeagueField: true });
      },
    },
    {
      name: 'unknown info field',
      mutate: (league: LeagueState) => {
        Object.assign(league.info, { obsoleteInfoField: true });
      },
    },
    {
      name: 'missing active season settings',
      mutate: (league: LeagueState) => {
        delete (league as Partial<LeagueState>).seasonSettings;
      },
    },
    {
      name: 'unknown active season setting',
      mutate: (league: LeagueState) => {
        (
          league.seasonSettings as unknown as Record<string, unknown>
        ).unknownSetting = true;
      },
    },
    {
      name: 'missing next-season draft',
      mutate: (league: LeagueState) => {
        delete (league as Partial<LeagueState>).nextSeason;
      },
    },
    {
      name: 'season calendar inconsistent with the active playoff',
      mutate: (league: LeagueState) => {
        league.info.lastWeek += 1;
      },
    },
    {
      name: 'invalid stage',
      mutate: (league: LeagueState) => {
        league.info.stage = 'invalid' as LeagueState['info']['stage'];
      },
    },
    {
      name: 'incomplete counters',
      mutate: (league: LeagueState) => {
        delete (league.idCounters as Partial<LeagueState['idCounters']>)
          .player;
      },
    },
    {
      name: 'non-record rivalry host seeds',
      mutate: (league: LeagueState) => {
        league.rivalryHostSeeds = [] as unknown as Record<string, string>;
      },
    },
    {
      name: 'team missing rating',
      mutate: (league: LeagueState) => {
        delete (league.teams[0] as Partial<LeagueState['teams'][number]>).rating;
      },
    },
    {
      name: 'team missing ranking',
      mutate: (league: LeagueState) => {
        delete (league.teams[0] as Partial<LeagueState['teams'][number]>).ranking;
      },
    },
    {
      name: 'team missing current last rank',
      mutate: (league: LeagueState) => {
        delete (league.teams[0] as Partial<LeagueState['teams'][number]>).last_rank;
      },
    },
    {
      name: 'team with an unknown field',
      mutate: (league: LeagueState) => {
        Object.assign(league.teams[0], { obsoleteTeamField: true });
      },
    },
    {
      name: 'team with removed strength-of-record fields',
      mutate: (league: LeagueState) => {
        Object.assign(league.teams[0], {
          strength_of_record: 0,
          strength_of_record_avg: 0,
        });
      },
    },
    {
      name: 'team with removed prestige change field',
      mutate: (league: LeagueState) => {
        Object.assign(league.teams[0], { prestige_change: 1 });
      },
    },
    {
      name: 'team with prestige outside the tier range',
      mutate: (league: LeagueState) => {
        league.teams[0].prestige = 8;
      },
    },
    {
      name: 'team with prestige below its floor',
      mutate: (league: LeagueState) => {
        league.teams[0].floor = 5;
        league.teams[0].prestige = 4;
      },
    },
    {
      name: 'team with prestige above its ceiling',
      mutate: (league: LeagueState) => {
        league.teams[0].ceiling = 3;
        league.teams[0].prestige = 4;
      },
    },
    {
      name: 'team with a non-finite rating',
      mutate: (league: LeagueState) => {
        league.teams[0].rating = Number.NaN;
      },
    },
    {
      name: 'conference with an unknown field',
      mutate: (league: LeagueState) => {
        Object.assign(league.conferences[0], { obsoleteConferenceField: true });
      },
    },
    {
      name: 'conference with an invalid championship ID',
      mutate: (league: LeagueState) => {
        league.conferences[0].championship = 0;
      },
    },
    {
      name: 'conference championship without frozen standings',
      mutate: (league: LeagueState) => {
        league.conferences[0].championship = 1;
      },
    },
    {
      name: 'frozen conference standings without a championship',
      mutate: (league: LeagueState) => {
        addFinalConferenceStandings(league);
        league.conferences[0].championship = null;
      },
    },
    {
      name: 'conference standings from another year',
      mutate: (league: LeagueState) => {
        addFinalConferenceStandings(league);
        league.conferences[0].finalStandings!.year -= 1;
      },
    },
    {
      name: 'conference standings missing a member',
      mutate: (league: LeagueState) => {
        addFinalConferenceStandings(league);
        league.conferences[0].finalStandings!.entries.pop();
      },
    },
    {
      name: 'conference standings with a duplicate team',
      mutate: (league: LeagueState) => {
        addFinalConferenceStandings(league);
        league.conferences[0].finalStandings!.entries[1].teamId = 1;
      },
    },
    {
      name: 'conference standings with a foreign team',
      mutate: (league: LeagueState) => {
        addFinalConferenceStandings(league);
        league.conferences[0].finalStandings!.entries[1].teamId = 99;
      },
    },
    {
      name: 'conference standings with a malformed entry',
      mutate: (league: LeagueState) => {
        addFinalConferenceStandings(league);
        Object.assign(league.conferences[0].finalStandings!.entries[0], {
          resolvedBy: 'coin_flip',
        });
      },
    },
    {
      name: 'malformed pending rivalry',
      mutate: (league: LeagueState) => {
        league.pending_rivalries = [{
          id: 1,
          teamA: 'Test State',
          teamB: 'Other State',
          name: null,
          homeTeam: null,
          awayTeam: null,
          neutralSite: false,
          venue: null,
        }];
        Object.assign(league.pending_rivalries[0], { obsoleteRivalryField: true });
      },
    },
    {
      name: 'invalid playoff state',
      mutate: (league: LeagueState) => {
        (
          league.playoff as unknown as { seeds: unknown }
        ).seeds = 'invalid';
      },
    },
    {
      name: 'unknown playoff field',
      mutate: (league: LeagueState) => {
        Object.assign(league.playoff, { obsoletePlayoffField: 1 });
      },
    },
    {
      name: 'missing resume snapshot field',
      mutate: (league: LeagueState) => {
        delete (league as Partial<LeagueState>).resumeSnapshot;
      },
    },
    {
      name: 'missing progression report field',
      mutate: (league: LeagueState) => {
        delete (league as Partial<LeagueState>).rosterProgression;
      },
    },
    {
      name: 'stale progression report',
      mutate: (league: LeagueState) => {
        league.info.stage = 'roster_cuts';
        league.rosterProgression = { year: league.info.currentYear - 1, returning: [], departing: [] };
      },
    },
    {
      name: 'malformed resume snapshot',
      mutate: (league: LeagueState) => {
        league.resumeSnapshot = {} as LeagueState['resumeSnapshot'];
      },
    },
    {
      name: 'resume snapshot with an unknown field',
      mutate: (league: LeagueState) => {
        league.resumeSnapshot = buildTestLeague('summary').resumeSnapshot;
        Object.assign(league.resumeSnapshot!, { obsoleteSnapshotField: true });
      },
    },
    {
      name: 'resume snapshot with an obsolete metric field',
      mutate: (league: LeagueState) => {
        league.resumeSnapshot = buildTestLeague('summary').resumeSnapshot;
        Object.assign(league.resumeSnapshot!.teams[0], { winsOverExpectationRank: 1 });
      },
    },
  ])(
    'rejects $name without changing the stored record',
    async ({ mutate }) => {
      const db = await getDb();
      const malformed = buildTestLeague('season');
      mutate(malformed);
      await db.put('league', { key: 'current', value: malformed });
      const before = await snapshot();

      await expect(loadLeague()).rejects.toMatchObject({
        code: 'INVALID_LEAGUE_STATE',
      });
      expect(await snapshot()).toEqual(before);
    },
  );

  it('accepts explicit null current-state values', async () => {
    const league = buildTestLeague('season');
    league.teams[0].last_rank = null;
    league.conferences[0].championship = null;
    const db = await getDb();
    await db.put('league', { key: 'current', value: league });

    await expect(loadLeague()).resolves.toEqual(league);
  });

  it('rejects an invalid league before save without replacing the stored league', async () => {
    const original = buildTestLeague('season');
    const db = await getDb();
    await db.put('league', { key: 'current', value: original });
    const invalid = structuredClone(original);
    Object.assign(invalid.info, { obsoleteInfoField: true });

    await expect(saveLeague(invalid)).rejects.toMatchObject({
      code: 'INVALID_LEAGUE_STATE',
    });
    expect((await db.get('league', 'current'))?.value).toEqual(original);
  });

  it.each([
    {
      name: 'missing',
      players: [],
    },
    {
      name: 'malformed',
      players: [buildTestPlayer({ first: '' })].map(player => ({
        ...player,
        rating: Number.NaN,
      })),
    },
    {
      name: 'assigned to an unknown team',
      players: [buildTestPlayer({ teamId: 999 })],
    },
    {
      name: 'with a redshirt for the active season',
      players: [buildTestPlayer({ starter: false, redshirtSeason: buildTestLeague('season').info.currentYear })],
    },
  ])('rejects a $name roster without repairing it', async ({ players }) => {
    const league = buildTestLeague('season');
    const db = await getDb();
    await db.put('league', { key: 'current', value: league });
    for (const player of players) {
      await db.put('players', player);
    }
    const before = await snapshot();

    await expect(requireCurrentRoster(league)).rejects.toMatchObject({
      code: 'INVALID_ROSTER_STATE',
    });
    await expect(loadLeaguePlayersSnapshot()).rejects.toMatchObject({
      code: 'INVALID_ROSTER_STATE',
    });
    expect(await snapshot()).toEqual(before);
  });
});
