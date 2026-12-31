import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildTestLeague, buildTestTeam } from '../test/fixtures';
import type { SuperlativesPageData } from '../types/pages';
import Superlatives from './Superlatives';

const mockUseDomainData = vi.hoisted(() => vi.fn());

vi.mock('../domain/hooks', () => ({ useDomainData: mockUseDomainData }));

const buildData = (): SuperlativesPageData => {
  const winner = buildTestTeam({ id: 1, name: 'Alpha State', abbreviation: 'ALP' });
  const loser = buildTestTeam({ id: 2, name: 'Beta Tech', abbreviation: 'BET' });
  const league = buildTestLeague('season', { teams: [winner, loser] });
  return {
    info: league.info,
    playoffTeams: league.seasonSettings.playoff.teams,
    team: winner,
    conferences: league.conferences,
    crazyGames: [],
    comebacks: [],
    playRankingsAvailable: true,
    upsets: [{
      gameId: 42,
      week: 8,
      label: 'Test Conference Championship',
      overtime: 2,
      winnerWinProbability: 0.075,
      winner: { id: 1, name: 'Alpha State', abbreviation: 'ALP', rank: 0, score: 31 },
      loser: { id: 2, name: 'Beta Tech', abbreviation: 'BET', rank: 3, score: 28 },
    }],
  };
};

const renderPage = (search = '') => renderToStaticMarkup(
  <MemoryRouter initialEntries={[`/league/superlatives${search}`]}>
    <Superlatives />
  </MemoryRouter>,
);

describe('Superlatives page', () => {
  beforeEach(() => {
    mockUseDomainData.mockReturnValue({ data: buildData(), loading: false, error: null });
  });

  it('renders the current-season list and responsive result views', () => {
    const markup = renderPage();

    expect(markup).toContain('Biggest Upsets');
    expect(markup).not.toContain('<h1');
    expect(markup).toContain('aria-label="Superlative categories"');
    expect(markup).not.toContain('pregame win probability of 10% or lower');
    expect(markup).not.toContain('Sort by');
    expect(markup.match(/aria-label="Biggest Upsets"/g)).toHaveLength(2);
    expect(markup).toContain('7.5%');
    expect(markup).toContain('31–28');
    expect(markup).toContain('2OT');
    expect(markup).toContain('href="/game/42"');
    expect(markup).toContain('Alpha State');
    expect(markup).toContain('#3');
  });

  it('renders the swing and comeback metrics in their respective tabs', () => {
    const data = buildData();
    const [game] = data.upsets;
    mockUseDomainData.mockReturnValue({
      data: {
        ...data,
        crazyGames: [{
          ...game,
          chaos: { score: 0.9, biggestRise: 0.7, biggestFall: 0.4 },
          winnerTimeline: [0.2, 0.6, 0.3, 1],
        }],
        comebacks: [{
          ...game,
          comeback: { deficit: 17, winnerScore: 7, loserScore: 24, clock: { period: 'regulation', quarter: 3, secondsLeft: 522 } },
        }],
      },
      loading: false,
      error: null,
    });

    const crazy = renderPage('?tab=crazy');
    expect(crazy).toContain('+70 / −40 pp');
    expect(crazy).not.toContain('Ranked by play-to-play swings');
    const comeback = renderPage('?tab=comebacks');
    expect(comeback).toContain('17-point comeback');
    expect(comeback).not.toContain('Ranked by the largest deficit erased');
    expect(comeback).toContain('Down 24–7 · Q3 · 8:42');
  });

  it('shows when play-by-play rankings resume after Season Summary', () => {
    mockUseDomainData.mockReturnValue({
      data: { ...buildData(), playRankingsAvailable: false },
      loading: false,
      error: null,
    });
    expect(renderPage('?tab=crazy')).toContain('Play-by-play rankings will resume');
  });

  it('renders the current-season empty state', () => {
    mockUseDomainData.mockReturnValue({
      data: { ...buildData(), upsets: [] },
      loading: false,
      error: null,
    });

    const markup = renderPage();
    expect(markup).toContain('No qualifying upsets yet');
    expect(markup).toContain('as the season progresses');
    expect(markup).not.toContain('aria-label="Biggest Upsets"');
  });
});
