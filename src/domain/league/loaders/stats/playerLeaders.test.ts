import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadLeaguePlayersSnapshot } from '../../../../db/leagueRepo';
import { getAllSeasonMemories } from '../../../../db/seasonMemoryRepo';
import {
  getGameLogsByYear,
  getAllGames,
  getAllHistoricalPlayers,
  getPlayerSeasonsByYear,
} from '../../../../db/simRepo';
import {
  buildTestLeague,
  buildTestPlayer,
  buildTestPlayerSeason,
  buildTestSeasonMemory,
  buildTestSeasonTeamSnapshot,
  buildTestTeam,
} from '../../../../test/fixtures';
import { loadPlayerLeaders } from './playerLeaders';

vi.mock('../../../../db/leagueRepo');
vi.mock('../../../../db/seasonMemoryRepo');
vi.mock('../../../../db/simRepo');

describe('loadPlayerLeaders', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    const teams = [
      buildTestTeam(),
      buildTestTeam({ id: 2, name: 'Alpha Tech', abbreviation: 'ALP' }),
    ];
    vi.mocked(loadLeaguePlayersSnapshot).mockResolvedValue({
      league: buildTestLeague('season', { teams }),
      players: [buildTestPlayer({ id: 1 })],
    });
    vi.mocked(getAllSeasonMemories).mockResolvedValue([]);
    vi.mocked(getGameLogsByYear).mockResolvedValue([]);
    vi.mocked(getAllGames).mockResolvedValue([]);
    vi.mocked(getAllHistoricalPlayers).mockResolvedValue([]);
    vi.mocked(getPlayerSeasonsByYear).mockResolvedValue([]);
  });

  it('preserves archived starter and yardage qualifications and player identities', async () => {
    vi.mocked(getAllSeasonMemories).mockResolvedValue([buildTestSeasonMemory({
      year: 2024,
      teamSnapshots: [
        buildTestSeasonTeamSnapshot(),
        buildTestSeasonTeamSnapshot({ teamId: 2 }),
      ],
    })]);
    vi.mocked(getPlayerSeasonsByYear).mockResolvedValue([
      buildTestPlayerSeason({
        playerId: 10,
        teamId: 2,
        position: 'qb',
        pass_attempts: 250,
        pass_completions: 150,
        pass_yards: 2500,
        sacks_taken: 20,
      }),
      buildTestPlayerSeason({
        playerId: 11,
        position: 'rb',
        starter: false,
        rush_attempts: 100,
        rush_yards: 900,
      }),
      buildTestPlayerSeason({
        playerId: 12,
        position: 'wr',
        receiving_catches: 8,
        receiving_targets: 12,
        receiving_yards: 101,
      }),
      buildTestPlayerSeason({
        year: 2023,
        playerId: 13,
        pass_attempts: 300,
        pass_yards: 3000,
      }),
      buildTestPlayerSeason({ playerId: 14, position: 'lb', tackles: 70, sacks: 8 }),
      buildTestPlayerSeason({ playerId: 15, position: 'k', extra_points_made: 30, extra_points_attempted: 31 }),
      buildTestPlayerSeason({ playerId: 16, position: 'p', punts: 4, punt_yards: 175, punt_touchbacks: 1 }),
    ]);
    vi.mocked(getAllHistoricalPlayers).mockResolvedValue([
      { id: 10, first: 'Transfer', last: 'Quarterback', pos: 'qb', stars: 4 },
      { id: 11, first: 'Reserve', last: 'Runner', pos: 'rb', stars: 3 },
      { id: 12, first: 'Retired', last: 'Receiver', pos: 'wr', stars: 3 },
      { id: 13, first: 'Wrong', last: 'Year', pos: 'qb', stars: 3 },
      { id: 14, first: 'Retired', last: 'Linebacker', pos: 'lb', stars: 3 },
      { id: 15, first: 'Retired', last: 'Kicker', pos: 'k', stars: 3 },
      { id: 16, first: 'Retired', last: 'Punter', pos: 'p', stars: 3 },
    ]);

    const result = await loadPlayerLeaders(2024);

    expect(result.selectedYear).toBe(2024);
    expect(result.stats.passing['10']).toMatchObject({
      first: 'Transfer',
      team: 'Alpha Tech',
      stats: { yards: 2500, pct: 60, sack_percent: 7.4 },
    });
    expect(result.stats.rushing).not.toHaveProperty('11');
    expect(result.stats.receiving['12']).toMatchObject({
      last: 'Receiver',
      stats: { yards: 101, targets: 12, catch_percent: 66.7 },
    });
    expect(result.stats.defense['14']).toMatchObject({ stats: { tackles: 70, sacks: 8 } });
    expect(result.stats.kicking['15']).toMatchObject({ stats: { extra_points_made: 30, points: 30 } });
    expect(result.stats.punting['16']).toMatchObject({ stats: { punt_average: 43.8, punt_touchbacks: 1 } });
    expect(result.stats.passing).not.toHaveProperty('13');
    expect(getGameLogsByYear).not.toHaveBeenCalled();
    expect(getAllGames).not.toHaveBeenCalled();
  });

  it('resolves an unavailable year to the current season', async () => {
    const result = await loadPlayerLeaders(1900);

    expect(result.selectedYear).toBe(2025);
    expect(result.years).toEqual([2025]);
    expect(getGameLogsByYear).toHaveBeenCalledOnce();
    expect(getAllGames).toHaveBeenCalledOnce();
  });
});
