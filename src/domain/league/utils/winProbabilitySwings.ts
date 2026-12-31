import type { WinProbabilityPoint } from '../../sim/winProbabilityTimeline';

const MIN_WIN_PROBABILITY_SWING = 0.05;

export const measureWinProbabilitySwings = (
  points: readonly WinProbabilityPoint[],
  winnerIsTeamA: boolean,
) => {
  const chance = (point: WinProbabilityPoint) =>
    winnerIsTeamA ? point.probabilityA : 1 - point.probabilityA;
  const deficit = (point: WinProbabilityPoint) =>
    winnerIsTeamA ? point.scoreB - point.scoreA : point.scoreA - point.scoreB;

  let chaosScore = 0;
  let biggestRise = 0;
  let biggestFall = 0;
  for (let index = 1; index < points.length; index++) {
    const previous = points[index - 1];
    const point = points[index];
    const final = index === points.length - 1;
    // The terminal point is forced to 100% for the winner. Credit it only if the last play took the lead.
    if (final && (deficit(previous) < 0 || deficit(point) >= 0)) continue;
    const swing = chance(point) - chance(previous);
    if (Math.abs(swing) + Number.EPSILON < MIN_WIN_PROBABILITY_SWING) continue;
    chaosScore += swing ** 2;
    biggestRise = Math.max(biggestRise, swing);
    biggestFall = Math.max(biggestFall, -swing);
  }

  return { score: chaosScore, biggestRise, biggestFall };
};
