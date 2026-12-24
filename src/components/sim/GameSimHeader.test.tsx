import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { SimMatchup } from '../../types/game';
import GameSimHeader from './GameSimHeader';

const matchup: SimMatchup = {
  awayTeam: { id: 1, name: 'Alabama', ranking: 5, record: '0-0 (0-0)' },
  homeTeam: { id: 2, name: 'Oklahoma', ranking: 14, record: '1-0 (0-0)' },
  neutralSite: false,
  awayScore: 7,
  homeScore: 14,
  awayIsTeamA: true,
  isAwayOnOffense: true,
  currentDriveNum: 0,
  quarter: 1,
  clockSecondsLeft: 900,
  inOvertime: false,
  overtimeCount: 0,
  awayTimeoutsRemaining: 3,
  homeTimeoutsRemaining: 2,
};

describe('GameSimHeader', () => {
  it('presents matchup, clock, timeouts, possession, and close action', () => {
    const markup = renderToStaticMarkup(
      <GameSimHeader
        matchup={matchup}
        isComplete={false}
        closeAction={<button aria-label="Close live simulation" />}
      />,
    );

    expect(markup).toContain('aria-label="Alabama, away team"');
    expect(markup).toContain('aria-label="Oklahoma, home team"');
    expect(markup).toMatch(/aria-label="Alabama score"[^>]*>7<\/span>/);
    expect(markup).toMatch(/aria-label="Oklahoma score"[^>]*>14<\/span>/);
    expect(markup).toContain('>Q1<');
    expect(markup).toContain('>15:00<');
    expect(markup).toContain('aria-label="3 timeouts remaining"');
    expect(markup).toContain('aria-label="2 timeouts remaining"');
    expect(markup).toMatch(/<img[^>]*football\.webp[^>]*alt="Possession"/);
    expect(markup).toContain('aria-label="Close live simulation"');
  });

  it('shows a final state without live possession or timeout indicators', () => {
    const markup = renderToStaticMarkup(
      <GameSimHeader matchup={matchup} isComplete />,
    );

    expect(markup).toContain('Final');
    expect(markup).not.toContain('timeouts remaining');
    expect(markup).not.toContain('alt="Possession"');
  });

  it('displays No. 25 and omits No. 26 from the scoreboard', () => {
    const markup = renderToStaticMarkup(
      <GameSimHeader
        matchup={{
          ...matchup,
          awayTeam: { ...matchup.awayTeam, ranking: 25 },
          homeTeam: { ...matchup.homeTeam, ranking: 26 },
        }}
        isComplete={false}
      />,
    );

    expect(markup).toContain('#25 ');
    expect(markup).not.toContain('#26 ');
  });

  it('shows the overtime period and possession without a regulation clock', () => {
    const markup = renderToStaticMarkup(
      <GameSimHeader
        matchup={{ ...matchup, inOvertime: true, overtimeCount: 2, isAwayOnOffense: false }}
        isComplete={false}
      />,
    );

    expect(markup).toContain('>2OT<');
    expect(markup).not.toContain('>15:00<');
    expect(markup).not.toContain('timeouts remaining');
    const homeTeam = markup.indexOf('aria-label="Oklahoma, home team"');
    expect(homeTeam).toBeGreaterThanOrEqual(0);
    expect(markup.indexOf('alt="Possession"')).toBeGreaterThan(homeTeam);
    expect(markup).not.toContain('aria-label="Close live simulation"');
  });
});
