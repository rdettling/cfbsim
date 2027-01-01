import { describe, expect, it } from 'vitest';
import { buildTestPlayCall, buildTestPlayTiming } from '../../../test/fixtures';
import type { WinProbabilityPoint } from '../../sim/winProbabilityTimeline';
import { measureWinProbabilitySwings, rankBiggestPlays } from './winProbabilitySwings';

const point = (probabilityA: number, scoreA = 0, scoreB = 0): WinProbabilityPoint => ({
  probabilityA,
  scoreA,
  scoreB,
  clock: { period: 'regulation', quarter: 4, secondsLeft: 1 },
  play: null,
});

const play = {
  call: buildTestPlayCall(),
  timing: buildTestPlayTiming(),
  header: '1st and 10',
  text: 'Run for a first down',
};

describe('win probability swings', () => {
  it('scores big swings in both directions and gives routine endings no extra credit', () => {
    const chaos = measureWinProbabilitySwings([
      point(0.2), point(0.21), point(0.8), point(0.25), point(0.9, 21, 20), point(1, 21, 20),
    ], true);
    expect(chaos.biggestRise).toBeCloseTo(0.65);
    expect(chaos.biggestFall).toBeCloseTo(0.55);
    expect(chaos.score).toBeCloseTo(0.59 ** 2 + 0.55 ** 2 + 0.65 ** 2);
  });

  it('credits a lead-taking walk-off', () => {
    const result = measureWinProbabilitySwings([
      point(0.62), point(0.9, 21, 7), point(0.98, 28, 17), point(0.7, 28, 24), point(0, 28, 30),
    ], false);
    expect(result.biggestRise).toBeCloseTo(0.7);
  });

  it('ranks individual plays by the size of their change in either direction', () => {
    const ranked = rankBiggestPlays([
      point(0.5),
      { ...point(0.7), play },
      { ...point(0.25), play },
      { ...point(0.25), play },
      { ...point(0.6), play },
    ]);

    expect(ranked.map(row => row.playNumber)).toEqual([2, 4, 1]);
    expect(ranked[0].changeA).toBeCloseTo(-0.45);
    expect(ranked[1].changeA).toBeCloseTo(0.35);
  });

  it('credits a game-ending missed kick and ignores the final kneel', () => {
    const before = point(0.4, 21, 20);
    const final = point(1, 21, 20);
    const missedKick = {
      ...final, play: { ...play, call: { kind: 'special_teams', concept: 'field_goal' } as const },
    };
    const kneel = { ...final, play: { ...play, call: { kind: 'clock_management', action: 'kneel' } as const } };

    expect(rankBiggestPlays([before, missedKick])[0].changeA).toBeCloseTo(0.6);
    expect(rankBiggestPlays([before, kneel])).toEqual([]);
    expect(rankBiggestPlays([before, { ...kneel, probabilityA: 0, scoreB: 22 }])[0].changeA).toBeCloseTo(-0.4);
  });
});
