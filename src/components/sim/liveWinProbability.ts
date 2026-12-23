import { winProbabilityClockForPlay } from '../../domain/sim/winProbability';
import type { WinProbabilitySnap } from '../../types/sim';
import type { GameSimSessionContext } from './gameSimSession';

export const currentWinProbabilitySnap = (context: GameSimSessionContext): WinProbabilitySnap | null => {
  const { currentDriveState, currentOffense, simGame } = context;
  if (!currentDriveState || !currentOffense) return null;
  const { phase, tryTiming, fieldPosition, down, yardsLeft } = currentDriveState;
  return {
    clock: tryTiming
      ? winProbabilityClockForPlay(tryTiming)
      : context.inOvertime
        ? { period: 'overtime', round: simGame.overtime }
        : { period: 'regulation', quarter: simGame.quarter, secondsLeft: simGame.clockSecondsLeft },
    phase,
    scoreA: simGame.scoreA,
    scoreB: simGame.scoreB,
    possession: currentOffense.id === simGame.teamA.id ? 'A' : 'B',
    fieldPosition,
    down,
    yardsToGo: yardsLeft,
  };
};
