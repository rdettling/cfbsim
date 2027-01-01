import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getGameDetailsByYear, getGamesByYear } from '../../../db/simRepo';
import { buildTestLeague, buildTestTeam } from '../../../test/fixtures';
import type { GameDetailRecord, GameRecord } from '../../../types/db';
import { GAME_TYPES } from '../../../types/news';
import { loadLeagueOrThrow } from '../leagueStore';
import { loadSuperlatives } from './superlatives';

vi.mock('../../../db/simRepo');
vi.mock('../leagueStore');

const teamA = buildTestTeam({ id: 1, name: 'Alpha State', abbreviation: 'ALP' });
const teamB = buildTestTeam({ id: 2, name: 'Beta Tech', abbreviation: 'BET' });

const game = (overrides: Partial<GameRecord> = {}): GameRecord => ({
  id: 1,
  teamAId: teamA.id,
  teamBId: teamB.id,
  homeTeamId: teamA.id,
  awayTeamId: teamB.id,
  neutralSite: false,
  venue: teamA.stadium,
  winnerId: teamA.id,
  baseLabel: 'Non-Conference',
  name: null,
  gameType: 'regular_season',
  rivalryKey: null,
  spreadA: '+21',
  spreadB: '-21',
  moneylineA: '+900',
  moneylineB: '-1200',
  winProbA: 0.1,
  winProbB: 0.9,
  weekPlayed: 4,
  year: 2025,
  rankATOG: 0,
  rankBTOG: 3,
  resultA: 'W',
  resultB: 'L',
  overtime: 0,
  quarter: 4,
  clockSecondsLeft: 0,
  scoreA: 27,
  scoreB: 24,
  watchability: 90,
  ...overrides,
});

describe('loadSuperlatives', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(loadLeagueOrThrow).mockResolvedValue(buildTestLeague('realignment', {
      teams: [teamA, teamB],
      info: { ...buildTestLeague('realignment').info, currentYear: 2025 },
    }));
  });

  it('projects qualifying winners on either side using game-time values', async () => {
    vi.mocked(getGamesByYear).mockResolvedValue([
      game(),
      game({
        id: 2,
        winnerId: teamB.id,
        winProbA: 0.925,
        winProbB: 0.075,
        weekPlayed: 9,
        rankATOG: 5,
        rankBTOG: 0,
        resultA: 'L',
        resultB: 'W',
        scoreA: 17,
        scoreB: 31,
        overtime: 2,
      }),
    ]);

    const result = await loadSuperlatives();

    expect(getGamesByYear).toHaveBeenCalledWith(2025);
    expect(getGameDetailsByYear).not.toHaveBeenCalled();
    expect(result.playRankingsAvailable).toBe(false);
    expect(result.crazyGames).toEqual([]);
    expect(result.comebacks).toEqual([]);
    expect(result.upsets).toEqual([
      {
        gameId: 2,
        week: 9,
        label: 'Non-Conference',
        overtime: 2,
        winnerWinProbability: 0.075,
        winner: { id: 2, name: 'Beta Tech', abbreviation: 'BET', rank: 0, score: 31 },
        loser: { id: 1, name: 'Alpha State', abbreviation: 'ALP', rank: 5, score: 17 },
      },
      {
        gameId: 1,
        week: 4,
        label: 'Non-Conference',
        overtime: 0,
        winnerWinProbability: 0.1,
        winner: { id: 1, name: 'Alpha State', abbreviation: 'ALP', rank: 0, score: 27 },
        loser: { id: 2, name: 'Beta Tech', abbreviation: 'BET', rank: 3, score: 24 },
      },
    ]);
  });

  it('orders upsets by lowest pregame probability, then newest week and game ID', async () => {
    vi.mocked(getGamesByYear).mockResolvedValue([
      game({ id: 1, weekPlayed: 4, winProbA: 0.08, winProbB: 0.92 }),
      game({ id: 2, weekPlayed: 9 }),
      game({ id: 3, weekPlayed: 9, winProbA: 0.06, winProbB: 0.94 }),
      game({ id: 4, weekPlayed: 9, winProbA: 0.06, winProbB: 0.94 }),
      game({ id: 5, weekPlayed: 7, winProbA: 0.04, winProbB: 0.96 }),
      game({ id: 6, weekPlayed: 8, winProbA: 0.06, winProbB: 0.94 }),
    ]);

    const result = await loadSuperlatives();
    expect(result.upsets.map(upset => upset.gameId)).toEqual([5, 4, 3, 6, 1, 2]);
  });

  it('excludes incomplete games and winners above the inclusive threshold', async () => {
    vi.mocked(getGamesByYear).mockResolvedValue([
      game({ id: 3, winProbA: 0.101, winProbB: 0.899 }),
      game({
        id: 4,
        winnerId: null,
        resultA: null,
        resultB: null,
        scoreA: null,
        scoreB: null,
        quarter: 1,
        clockSecondsLeft: 900,
      }),
      game({ id: 5, winProbA: 0.9, winProbB: 0.1 }),
    ]);

    const result = await loadSuperlatives();

    expect(result.upsets).toEqual([]);
  });

  it('joins full-season game details through Season Summary and fails on missing results', async () => {
    vi.mocked(loadLeagueOrThrow).mockResolvedValue(buildTestLeague('summary', {
      teams: [teamA, teamB],
      info: { ...buildTestLeague('summary').info, currentYear: 2025 },
    }));
    vi.mocked(getGamesByYear).mockResolvedValue([game()]);
    vi.mocked(getGameDetailsByYear).mockResolvedValue([]);

    await expect(loadSuperlatives()).rejects.toThrow('Completed current-season game 1 has no detail record.');
    expect(getGameDetailsByYear).toHaveBeenCalledWith(2025);

    const play = {
      call: { kind: 'scrimmage', offense: 'inside_run', defense: 'base' },
      timing: { kind: 'overtime', period: 1 },
      startingFP: 75,
      down: 1,
      yardsLeft: 10,
      header: 'First down',
      text: 'Rush',
    };
    const detail = {
      gameId: 1,
      year: 2025,
      drives: [
        { offenseId: teamB.id, result: 'touchdown', plays: [{ ...play, scoreA: 0, scoreB: 0 }] },
        { offenseId: teamA.id, result: 'touchdown', plays: [{ ...play, scoreA: 0, scoreB: 14 }] },
      ],
    } as unknown as GameDetailRecord;
    vi.mocked(getGameDetailsByYear).mockResolvedValue([detail]);

    const result = await loadSuperlatives();
    expect(result.playRankingsAvailable).toBe(true);
    expect(result.crazyGames[0].winnerTimeline).toHaveLength(3);
    expect(result.comebacks[0]).toMatchObject({
      gameId: 1,
      comeback: { deficit: 14, winnerScore: 0, loserScore: 14, clock: { period: 'overtime', round: 1 } },
    });
  });

  it('ranks deficits first and breaks ties by quarter, time remaining, and overtime', async () => {
    vi.mocked(loadLeagueOrThrow).mockResolvedValue(buildTestLeague('season', {
      teams: [teamA, teamB],
      info: { ...buildTestLeague('season').info, currentYear: 2025 },
    }));
    const regulation = (quarter: number, secondsLeft: number) => ({
      kind: 'regulation',
      start: { quarter, secondsLeft },
    });
    const cases = [
      { id: 1, timing: regulation(1, 600), deficit: 14 },
      { id: 2, timing: { kind: 'overtime', period: 2 }, deficit: 7 },
      { id: 3, timing: regulation(4, 300), deficit: 7 },
      { id: 4, timing: regulation(4, 60), deficit: 7 },
      { id: 5, timing: { kind: 'overtime', period: 1 }, deficit: 7 },
      { id: 6, timing: regulation(3, 10), deficit: 7 },
    ];
    vi.mocked(getGamesByYear).mockResolvedValue(cases.map(({ id }) => game({ id })));
    vi.mocked(getGameDetailsByYear).mockResolvedValue(cases.map(({ id, timing, deficit }) => ({
      gameId: id,
      year: 2025,
      drives: [{
        offenseId: teamA.id,
        result: 'touchdown',
        plays: [0, deficit].map(scoreB => ({
          call: { kind: 'scrimmage', offense: 'inside_run', defense: 'base' },
          timing,
          startingFP: 25,
          down: 1,
          yardsLeft: 10,
          scoreA: 0,
          scoreB,
        })),
      }],
    } as unknown as GameDetailRecord)));

    const result = await loadSuperlatives();
    expect(result.comebacks.map(row => row.gameId)).toEqual([1, 2, 5, 4, 3, 6]);
  });

  it('includes qualifying results from every persisted game type', async () => {
    vi.mocked(getGamesByYear).mockResolvedValue(GAME_TYPES.map((gameType, index) => game({
      id: index + 1,
      gameType,
      baseLabel: gameType,
      weekPlayed: index + 1,
    })));

    const result = await loadSuperlatives();

    expect(result.upsets.map(upset => upset.label)).toEqual([...GAME_TYPES].reverse());
  });
});
