import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { WinProbabilityPoint } from '../../domain/sim/winProbabilityTimeline';
import WinProbabilityChart from './WinProbabilityChart';

const points: WinProbabilityPoint[] = [
  { clock: { period: 'regulation', quarter: 1, secondsLeft: 900 }, probabilityA: 0.45, scoreA: 0, scoreB: 0, play: null },
  { clock: { period: 'regulation', quarter: 2, secondsLeft: 540 }, probabilityA: 0.71, scoreA: 17, scoreB: 7, play: null },
];

describe('WinProbabilityChart', () => {
  it('labels the latest chart point while a different play is highlighted', () => {
    const markup = renderToStaticMarkup(
      <WinProbabilityChart
        points={points}
        team={{ name: 'Beta' }}
        opponent={{ name: 'Alpha' }}
        focusIsTeamA={false}
        complete={false}
        hoveredIndex={0}
        showCurrentProbability
      />,
    );

    expect(markup).toContain('Current Beta win probability: 29%.');
    expect(markup).toMatch(/<text class="current-probability"[^>]*>29%<\/text>/);
    expect(markup).toContain('Beta 55%, Alpha 45%');
  });
});
