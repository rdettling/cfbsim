import { getPlayStartClock } from '../../domain/sim/clock';
import type { GameSimulation, WinProbabilitySnap } from '../../types/sim';

export const currentWinProbabilitySnap = ({ driveState, possession }: GameSimulation): WinProbabilitySnap => {
  const { game, offense, overtimePossession } = possession;
  const { phase, tryTiming, fieldPosition, down, yardsLeft } = driveState;
  return {
    clock: tryTiming
      ? getPlayStartClock(tryTiming)
      : overtimePossession !== null
        ? { period: 'overtime', round: game.overtime }
        : { period: 'regulation', quarter: game.quarter, secondsLeft: game.clockSecondsLeft },
    phase,
    scoreA: game.scoreA,
    scoreB: game.scoreB,
    possession: offense.id === game.teamA.id ? 'A' : 'B',
    fieldPosition,
    down,
    yardsToGo: yardsLeft,
  };
};
