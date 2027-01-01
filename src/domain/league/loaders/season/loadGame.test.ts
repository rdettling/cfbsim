import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getHistoricalGamesForTeam,
  getHistoricalGamesIndex,
} from '../../../../db/baseData';
import { loadLeaguePlayersSnapshot } from '../../../../db/leagueRepo';
import { getGameNews } from '../../../../db/newsRepo';
import {
  getGamesByTeam,
  getGamesByYear,
  getAllHistoricalPlayers,
  getPlayerSeasonsByYear,
  getGameById,
  getGameDetail,
  getGameDetailsByYear,
} from '../../../../db/simRepo';
import { buildTestGameBoxScore, buildTestLeague, buildTestTeam } from '../../../../test/fixtures';
import type { GameRecord } from '../../../../types/db';
import { loadGame } from './loadGame';

vi.mock('../../../../db/baseData');
vi.mock('../../../../db/leagueRepo');
vi.mock('../../../../db/newsRepo');
vi.mock('../../../../db/simRepo');

const targetGame: GameRecord = {
  id: 100,
  teamAId: 1,
  teamBId: 2,
  homeTeamId: 1,
  awayTeamId: 2,
  neutralSite: false,
  venue: 'Alpha Stadium',
  winnerId: null,
  baseLabel: 'Non-Conference',
  name: null,
  gameType: 'regular_season',
  rivalryKey: null,
  spreadA: '-3',
  spreadB: '+3',
  moneylineA: '-150',
  moneylineB: '+130',
  winProbA: 0.6,
  winProbB: 0.4,
  weekPlayed: 4,
  year: 2026,
  rankATOG: 1,
  rankBTOG: 2,
  resultA: null,
  resultB: null,
  overtime: 0,
  quarter: 1,
  clockSecondsLeft: 900,
  scoreA: null,
  scoreB: null,
  watchability: 50,
};

describe('loadGame historical matchups', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    const alpha = buildTestTeam({ id: 1, name: 'Alpha', abbreviation: 'ALP' });
    const beta = buildTestTeam({ id: 2, name: 'Beta', abbreviation: 'BET' });
    const user = buildTestTeam({ id: 3, name: 'User State', abbreviation: 'USR' });
    const league = buildTestLeague('season', {
      info: {
        ...buildTestLeague('season').info,
        currentYear: 2026,
        startYear: 2026,
        team: user.name,
      },
      teams: [alpha, beta, user],
    });
    vi.mocked(loadLeaguePlayersSnapshot).mockResolvedValue({ league, players: [] });
    vi.mocked(getGameById).mockResolvedValue(targetGame);
    vi.mocked(getGamesByTeam).mockResolvedValue([targetGame]);
    vi.mocked(getGamesByYear).mockResolvedValue([targetGame]);
    vi.mocked(getGameDetailsByYear).mockResolvedValue([]);
    vi.mocked(getGameDetail).mockResolvedValue(undefined);
    vi.mocked(getGameNews).mockResolvedValue(null);
    vi.mocked(getAllHistoricalPlayers).mockResolvedValue([]);
    vi.mocked(getPlayerSeasonsByYear).mockResolvedValue([]);
    vi.mocked(getHistoricalGamesIndex).mockResolvedValue({
      source: 'CollegeFootballData.com',
      years: [2025],
    });
    vi.mocked(getHistoricalGamesForTeam).mockResolvedValue({
      team: 'Alpha',
      games: [{
        sourceId: 10,
        year: 2025,
        weekPlayed: 2,
        opponent: 'Beta',
        location: 'Away',
        teamScore: 24,
        opponentScore: 21,
        label: 'Historical Matchup',
      }],
    });
  });

  it('loads only Team A history and projects an eligible real meeting', async () => {
    const data = await loadGame(100);

    expect(getHistoricalGamesForTeam).toHaveBeenCalledWith('Alpha');
    expect(data.previousMatchups).toEqual({
      rows: [{
        rowKey: 'historical:10',
        source: 'historical',
        gameId: null,
        year: 2025,
        week: 2,
        label: 'Historical Matchup',
        site: 'teamB-home',
        teamAScore: 24,
        teamBScore: 21,
        winnerSide: 'teamA',
      }],
      series: { teamAWins: 1, teamBWins: 0, ties: 0 },
    });
  });

  it.each([
    { week: 4, userTeam: 'Alpha', mode: 'play' },
    { week: 4, userTeam: 'User State', mode: 'watch' },
    { week: 3, userTeam: 'Alpha', mode: null },
  ])('projects live mode $mode for league week $week', async ({
    week, userTeam, mode,
  }) => {
    const { league, players } = await vi.mocked(loadLeaguePlayersSnapshot)();
    vi.mocked(loadLeaguePlayersSnapshot).mockResolvedValue({
      league: { ...league, info: { ...league.info, currentWeek: week, team: userTeam } },
      players,
    });
    const data = await loadGame(targetGame.id);
    expect(data).toMatchObject({ kind: 'preview', liveSimMode: mode });
    expect(getGamesByYear).toHaveBeenCalledWith(targetGame.year);
    expect(getGameDetailsByYear).toHaveBeenCalledWith(targetGame.year);
    expect(getGameDetail).not.toHaveBeenCalled();
  });

  it('loads the archived box score without reading a season of previews', async () => {
    vi.mocked(getGameById).mockResolvedValue({
      ...targetGame,
      winnerId: 1,
      scoreA: 28,
      scoreB: 21,
      resultA: 'W',
      resultB: 'L',
    });
    vi.mocked(getGameDetail).mockResolvedValue({
      gameId: targetGame.id, year: targetGame.year, drives: [], teamStats: buildTestGameBoxScore(), playerStats: [],
    });

    const data = await loadGame(targetGame.id);
    expect(data).toMatchObject({ kind: 'result', drives: [], resultSummary: { teamA: { totalYards: 0 } } });
    expect(data).not.toHaveProperty('preview');
    expect(getGamesByTeam).toHaveBeenCalledWith(targetGame.teamAId);
    expect(getGameDetail).toHaveBeenCalledWith(targetGame.id);
    expect(getGamesByYear).not.toHaveBeenCalled();
    expect(getGameDetailsByYear).not.toHaveBeenCalled();
  });

  it('rejects a completed game whose box score is missing', async () => {
    vi.mocked(getGameById).mockResolvedValue({
      ...targetGame,
      winnerId: 1,
      scoreA: 28,
      scoreB: 21,
      resultA: 'W',
      resultB: 'L',
    });

    await expect(loadGame(targetGame.id)).rejects.toMatchObject({ code: 'INVALID_GAME_DETAIL_RECORD' });
  });

  it('does not load a static lookup when no indexed year predates the dynasty', async () => {
    const snapshot = await vi.mocked(loadLeaguePlayersSnapshot)();
    vi.mocked(loadLeaguePlayersSnapshot).mockResolvedValue({
      ...snapshot,
      league: {
        ...snapshot.league,
        info: { ...snapshot.league.info, startYear: 2025 },
      },
    });

    const data = await loadGame(100);

    expect(data.previousMatchups).toEqual({
      rows: [],
      series: { teamAWins: 0, teamBWins: 0, ties: 0 },
    });
    expect(getHistoricalGamesForTeam).not.toHaveBeenCalled();
  });
});
