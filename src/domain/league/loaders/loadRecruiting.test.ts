import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDb } from '../../../db/db';
import {
  buildTestLeague,
  buildTestPlayer,
  buildTestTeam,
} from '../../../test/fixtures';
import {
  buildRecruitingProspect,
  buildRecruitingState,
} from '../../../test/recruitingFixtures';
import type { PlayerRecord } from '../../../types/db';
import type { LeagueState } from '../../../types/league';
import type { RecruitingState } from '../../../types/recruiting';
import { buildRecruitingContext } from '../../recruiting/context';
import { createTeamRecruitingStates } from '../../recruiting/state';
import { loadRecruiting } from './loadRecruiting';

const stores = [
  'baseData',
  'league',
  'recruiting',
  'players',
  'games',
  'gameDetails',
  'newsItems',
  'playerSeasons',
  'historicalPlayers',
  'playerOrigins',
] as const;

const resetDatabase = async () => {
  const db = await getDb();
  const tx = db.transaction([...stores], 'readwrite');
  await Promise.all(stores.map(store => tx.objectStore(store).clear()));
  await tx.done;
};

const writeRecruitingFixture = async (
  league: LeagueState,
  state: RecruitingState,
  players: PlayerRecord[],
) => {
  const db = await getDb();
  const tx = db.transaction(['league', 'recruiting', 'players'], 'readwrite');
  await tx.objectStore('league').put({ key: 'current', value: league });
  await tx.objectStore('recruiting').put({ key: 'current', value: state });
  await Promise.all(players.map(player => tx.objectStore('players').put(player)));
  await tx.done;
};

const seedRecruiting = async () => {
  const prospect = buildRecruitingProspect({
    interest: [
      {
        teamId: 1,
        fit: 80,
        initial: 32,
        earned: 25,
        lifetimePoints: 20,
      },
    ],
  });
  const state = buildRecruitingState({
    round: 2,
    status: 'active',
    version: 4,
    prospects: [prospect],
    teams: [
      {
        teamId: 1,
        board: [prospect.id],
        allocations: { [prospect.id]: 15 },
        commitmentIds: [],
        baseSigningCapacity: 1,
        oversignCapacity: 5,
        pointBudget: 105,
      },
    ],
  });
  await writeRecruitingFixture(buildTestLeague('recruiting'), state, [buildTestPlayer()]);
};

const snapshot = async () => {
  const db = await getDb();
  return {
    league: await db.get('league', 'current'),
    recruiting: await db.get('recruiting', 'current'),
    players: await db.getAll('players'),
  };
};

describe('loadRecruiting', () => {
  beforeEach(resetDatabase);

  it('returns a public-only command projection without writing', async () => {
    await seedRecruiting();
    const before = await snapshot();

    const result = await loadRecruiting();

    expect(result.cursor).toEqual({
      stage: 'recruiting',
      year: 2025,
      round: 2,
      status: 'active',
      version: 4,
    });
    expect(result.userRecruiting).toMatchObject({
      pointBudget: 105,
      perProspectCap: 21,
      boardIds: [1],
      remainingBaseSlots: 1,
    });
    expect(result.userRecruiting).not.toHaveProperty('allocations');
    expect(result.userRecruiting).not.toHaveProperty('savedPoints');
    expect(result.userRecruiting).not.toHaveProperty('remainingPoints');
    expect(result.rules).toEqual({
      meaningfulPursuitPoints: 10,
    });
    expect(result.prospects[0]).toMatchObject({
      id: 1,
      nationalRank: 1,
      onUserBoard: true,
      leaderTeamId: 1,
      leaderInterest: 57,
      userBid: { currentInterest: 57, fit: 80, aiPoints: 21 },
      standings: [
        {
          teamId: 1,
          totalInterest: 57,
          lifetimePoints: 20,
          offerActive: true,
          meaningful: true,
          eligible: true,
          leader: true,
        },
      ],
    });
    expect(result.prospects[0]).not.toHaveProperty('userAllocation');
    expect(result.prospects[0]).not.toHaveProperty('ratingFr');
    expect(result.prospects[0]).not.toHaveProperty('ratingSo');
    expect(result.prospects[0]).not.toHaveProperty('publicRatingMin');
    expect(result.prospects[0]).not.toHaveProperty('publicRatingMax');
    expect(result.cursor).not.toHaveProperty('seed');
    expect(await snapshot()).toEqual(before);
  });

  it('shows the current eligible leader alongside the forecast without awarding a recruit', async () => {
    const teams = [
      buildTestTeam({ prestige: 1, ranking: 2, state: 'OS' }),
      buildTestTeam({ id: 2, name: 'Prospect State', abbreviation: 'PST', prestige: 7 }),
    ];
    const players = teams.map(team => buildTestPlayer({ id: team.id, teamId: team.id }));
    const context = buildRecruitingContext(teams, players);
    const prospect = buildRecruitingProspect({
      stars: 5,
      interest: [{ teamId: 2, fit: 100, initial: 40, earned: 25, lifetimePoints: 20 }],
    });
    const [user, rival] = createTeamRecruitingStates(teams, context);
    rival.board = [prospect.id];
    const state = buildRecruitingState({
      round: 1,
      status: 'active',
      prospects: [prospect],
      teams: [user, rival],
    });
    await writeRecruitingFixture(buildTestLeague('recruiting', { teams }), state, players);

    const { prospects: [projected] } = await loadRecruiting();

    expect(projected.standings.filter(row => row.eligible).map(row => row.teamId)).toEqual([2]);
    expect(projected.projectedRivalOffers.map(offer => offer.teamId)).toEqual([2]);
    expect(projected).toMatchObject({ leaderTeamId: 2, commitment: null });
  });

  it('is stable across repeated reads', async () => {
    await seedRecruiting();

    expect(await loadRecruiting()).toEqual(await loadRecruiting());
  });

  it('returns the exact gated projection off-stage', async () => {
    const db = await getDb();
    await db.put('league', {
      key: 'current',
      value: buildTestLeague('season'),
    });
    await db.put('players', buildTestPlayer());

    const result = await loadRecruiting();

    expect(result).toMatchObject({
      cursor: null,
      userRecruiting: null,
      prospects: [],
      positions: [],
      rules: null,
    });
  });

  it('fails when active-stage recruiting state is missing or malformed', async () => {
    const db = await getDb();
    await db.put('league', {
      key: 'current',
      value: buildTestLeague('recruiting'),
    });
    await db.put('players', buildTestPlayer());

    await expect(loadRecruiting()).rejects.toMatchObject({
      code: 'STATE_MISSING',
    });

    const malformed = Object.assign(
      buildRecruitingState({ status: 'active' }),
      { legacy: true },
    );
    await db.put('recruiting', {
      key: 'current',
      value: malformed,
    });
    await expect(loadRecruiting()).rejects.toMatchObject({
      code: 'INVALID_RECRUITING_STATE',
    });
  });
});
