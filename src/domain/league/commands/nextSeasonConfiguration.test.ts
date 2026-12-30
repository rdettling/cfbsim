import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDb } from '../../../db/db';
import { buildTestLeague } from '../../../test/fixtures';
import type { LeagueState } from '../../../types/league';
import {
  validateNextSeasonConfiguration,
  updateNextSeasonConfiguration,
} from './nextSeasonConfiguration';

const resetDatabase = async () => {
  const db = await getDb();
  await db.clear('league');
};

const seedLeague = async (league: LeagueState) => {
  const db = await getDb();
  await db.put('league', { key: 'current', value: league });
};

describe('next-season configuration', () => {
  beforeEach(async () => {
    await resetDatabase();
    await seedLeague(buildTestLeague('realignment'));
  });

  it.each([2, 4] as const)(
    'rejects champion bids for the %s-team playoff format',
    playoffTeams => {
      expect(() =>
        validateNextSeasonConfiguration({
          conferencePolicy: 'current',
          postseasonPolicy: 'custom',
          playoff: { teams: playoffTeams, selection: { type: 'conference-champions', autobids: 8 }, seeding: { type: 'champions-first', count: 4 } },
        }),
      ).toThrow('selection rule is invalid');
    },
  );

  it('persists a partial update and returns the authoritative configuration', async () => {
    await expect(
      updateNextSeasonConfiguration({
        conferencePolicy: 'current',
        postseasonPolicy: 'custom',
        playoff: { teams: 4, selection: { type: 'at-large' }, seeding: { type: 'straight' } },
      }),
    ).resolves.toMatchObject({
      conferencePolicy: 'current',
      postseasonPolicy: 'custom',
      playoff: { teams: 4, selection: { type: 'at-large' }, seeding: { type: 'straight' } },
    });

    const db = await getDb();
    const persisted = await db.get('league', 'current');
    expect((persisted?.value as LeagueState).nextSeason).toMatchObject({
      conferencePolicy: 'current',
      postseasonPolicy: 'custom',
      playoff: { teams: 4, selection: { type: 'at-large' }, seeding: { type: 'straight' } },
    });
  });

  it('serializes simultaneous partial updates without losing unrelated fields', async () => {
    await Promise.all([
      updateNextSeasonConfiguration({ conferencePolicy: 'current' }),
      updateNextSeasonConfiguration({ postseasonPolicy: 'custom', playoff: { teams: 12, selection: { type: 'at-large' }, seeding: { type: 'straight' } } }),
    ]);

    const db = await getDb();
    const persisted = await db.get('league', 'current');
    expect((persisted?.value as LeagueState).nextSeason).toMatchObject({
      conferencePolicy: 'current',
      postseasonPolicy: 'custom',
    });
  });

  it('persists a custom 24-team rule set with independent bid and priority counts', async () => {
    const playoff = {
      teams: 24,
      selection: { type: 'conference-champions', autobids: 6 },
      seeding: { type: 'champions-first', count: 4 },
    } as const;
    await expect(updateNextSeasonConfiguration({
      postseasonPolicy: 'custom',
      playoff,
    })).resolves.toMatchObject({ playoff });
    const db = await getDb();
    const persisted = await db.get('league', 'current');
    expect((persisted?.value as LeagueState).nextSeason.playoff).toEqual(playoff);
  });

  it('rejects invalid input and off-stage updates without persistence', async () => {
    const db = await getDb();
    const before = await db.get('league', 'current');

    await expect(
      updateNextSeasonConfiguration({
        playoff: { teams: 12, selection: { type: 'conference-champions', autobids: 11 }, seeding: { type: 'straight' } },
      }),
    ).rejects.toThrow('between 1 and 10');
    expect(await db.get('league', 'current')).toEqual(before);

    await seedLeague(buildTestLeague('summary'));
    await expect(
      updateNextSeasonConfiguration({ conferencePolicy: 'current' }),
    ).rejects.toMatchObject({
      expectedStage: 'realignment',
      actualStage: 'summary',
    });
    expect(
      ((await db.get('league', 'current'))?.value as LeagueState).info.stage,
    ).toBe('summary');
  });
});
