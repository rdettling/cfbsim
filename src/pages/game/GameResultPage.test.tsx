import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { describe, expect, it } from 'vitest';
import {
  buildTestLeague,
  buildTestPlayCall,
  buildTestPlayParticipants,
  buildTestPlayTiming,
  buildTestTeam,
} from '../../test/fixtures';
import type { GamePageData } from '../../types/pages';
import GameResultPage from './GameResultPage';

const emptyPreview = {
  gamesPlayed: 0,
  stats: {
    yards_per_game: 0,
    pass_yards_per_game: 0,
    pass_tds_per_game: 0,
    rush_yards_per_game: 0,
    turnovers_per_game: 0,
    points_per_game: 0,
  },
  ranks: {
    yards_per_game: 1,
    pass_yards_per_game: 1,
    pass_tds_per_game: 1,
    rush_yards_per_game: 1,
    turnovers_per_game: 1,
    points_per_game: 1,
  },
  topStarters: [],
  lastFiveGames: [],
};
const desktopTheme = createTheme({
  components: {
    MuiUseMediaQuery: {
      defaultProps: { ssrMatchMedia: () => ({ matches: true }) },
    },
  },
});

describe('GameResultPage', () => {
  it.each([false, true])('opens results on Overview with available game detail (%s)', hasPlays => {
    const league = buildTestLeague('season');
    const teamA = buildTestTeam({ id: 1, name: 'Away State' });
    const teamB = buildTestTeam({ id: 2, name: 'Home Tech' });
    const data = {
      info: league.info,
      playoffTeams: league.seasonSettings.playoff.teams,
      team: teamA,
      conferences: league.conferences,
      liveSimMode: null,
      game: {
        id: 10,
        label: 'Regular Season',
        base_label: 'Regular Season',
        name: 'Away State at Home Tech',
        weekPlayed: 4,
        year: 2026,
        teamA,
        teamB,
        homeTeamId: 2,
        awayTeamId: 1,
        neutralSite: false,
        venue: null,
        rankATOG: 8,
        rankBTOG: 12,
        spreadA: '+2.5',
        spreadB: '-2.5',
        moneylineA: '+120',
        moneylineB: '-140',
        winProbA: 0.45,
        winProbB: 0.55,
        winnerId: 1,
        scoreA: 24,
        scoreB: 21,
        resultA: 'W',
        resultB: 'L',
        overtime: 0,
        story: null,
      },
      preview: { teamA: emptyPreview, teamB: emptyPreview },
      resultSummary: null,
      drives: hasPlays ? [{
        driveNum: 1,
        offense: teamA.name,
        defense: teamB.name,
        startingFP: 25,
        result: 'Touchdown',
        points: 6,
        plays: [{
          id: 1,
          down: 1,
          yardsLeft: 10,
          startingFP: 25,
          playType: 'run',
          yardsGained: 75,
          text: '75-yard touchdown run',
          header: '1st and 10',
          result: 'touchdown',
          scoreA: 0,
          scoreB: 0,
          call: buildTestPlayCall(),
          participants: buildTestPlayParticipants(),
          timing: buildTestPlayTiming(),
        }],
      }] : [],
      previousMatchups: {
        rows: [{
          rowKey: 'simulated:9',
          source: 'simulated',
          gameId: 9,
          year: 2025,
          week: 4,
          label: 'Regular Season',
          site: 'teamB-home',
          teamAScore: 21,
          teamBScore: 14,
          winnerSide: 'teamA',
        }],
        series: { teamAWins: 1, teamBWins: 0, ties: 0 },
      },
      detailUnavailable: !hasPlays,
    } as GamePageData;

    const markup = renderToStaticMarkup(
      <MemoryRouter>
        <GameResultPage data={data} />
      </MemoryRouter>,
    );

    expect(markup).toContain('role="tabpanel" id="game-result-sections-panel-overview"');
    expect(markup).toContain('>Matchup</button>');
    expect(markup).not.toContain('Pregame odds');
    expect(markup).not.toContain('Previous Matchups');
    expect(markup.includes('>Drives</button>')).toBe(hasPlays);
    expect(markup.includes('role="slider"')).toBe(hasPlays);
    expect(markup).not.toContain('>Stats</button>');
    expect(markup).not.toContain('Box Score');
    expect(markup).toContain('No written recap is available');
    expect(markup.includes('Detailed game data is no longer available')).toBe(!hasPlays);

    const desktopMarkup = renderToStaticMarkup(
      <ThemeProvider theme={desktopTheme}>
        <MemoryRouter>
          <GameResultPage data={data} />
        </MemoryRouter>
      </ThemeProvider>,
    );
    const overviewStart = desktopMarkup.indexOf('role="tabpanel" id="game-result-sections-panel-overview"');
    const matchupStart = desktopMarkup.indexOf('aria-label="Matchup"');
    expect(overviewStart).toBeGreaterThan(-1);
    expect(matchupStart).toBeGreaterThan(overviewStart);
    expect(desktopMarkup.slice(overviewStart, matchupStart).includes('role="slider"')).toBe(hasPlays);
    expect(desktopMarkup.slice(matchupStart)).toContain('Pregame odds');
    expect(desktopMarkup.slice(matchupStart)).toContain('Previous Matchups');
  });
});
