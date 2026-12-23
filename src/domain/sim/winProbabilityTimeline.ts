import type { Drive, GameData } from '../../types/game';
import type { WinProbabilityClock, WinProbabilitySnap } from '../../types/sim';
import { SECONDS_PER_QUARTER } from './clock';
import { estimateWinProbability, winProbabilityClockForPlay } from './winProbability';
import coefficients from './winProbabilityCoefficients.json';

export type WinProbabilityPoint = {
  clock: WinProbabilityClock;
  probabilityA: number;
  scoreA: number;
  scoreB: number;
  playHeader: string | null;
  playText: string | null;
};

const kickoffClock = { period: 'regulation', quarter: 1, secondsLeft: SECONDS_PER_QUARTER } as const;
const endOfRegulation = { period: 'regulation', quarter: 4, secondsLeft: 0 } as const;

export const buildWinProbabilityTimeline = (
  game: Pick<GameData, 'teamA' | 'scoreA' | 'scoreB'>,
  drives: Drive[],
  prior: number,
  current: WinProbabilitySnap | null,
  complete: boolean,
): WinProbabilityPoint[] => {
  const points: WinProbabilityPoint[] = [{
    clock: kickoffClock,
    probabilityA: prior,
    scoreA: 0,
    scoreB: 0,
    playHeader: null,
    playText: null,
  }];
  let previousPlay: Drive['plays'][number] | null = null;
  const addPoint = (state: WinProbabilitySnap) => {
    points.push({
      clock: state.clock,
      probabilityA: estimateWinProbability(coefficients, prior, state),
      scoreA: state.scoreA,
      scoreB: state.scoreB,
      playHeader: previousPlay?.header ?? null,
      playText: previousPlay?.text ?? null,
    });
  };

  for (const drive of drives) {
    const possession = drive.offense === game.teamA.name ? 'A' : 'B';
    for (const play of drive.plays) {
      if (previousPlay) {
        addPoint({
          phase: play.timing.kind === 'try' ? 'try' : 'scrimmage',
          clock: winProbabilityClockForPlay(play.timing),
          scoreA: play.scoreA,
          scoreB: play.scoreB,
          possession,
          fieldPosition: play.startingFP,
          down: play.down,
          yardsToGo: play.yardsLeft,
        });
      }
      previousPlay = play;
    }
  }

  if (complete) {
    const clock = points[points.length - 1].clock;
    points.push({
      clock: clock?.period === 'overtime' ? clock : endOfRegulation,
      probabilityA: Number(game.scoreA > game.scoreB),
      scoreA: game.scoreA,
      scoreB: game.scoreB,
      playHeader: previousPlay?.header ?? null,
      playText: previousPlay?.text ?? null,
    });
  } else if (previousPlay && current) {
    addPoint(current);
  }
  return points;
};
