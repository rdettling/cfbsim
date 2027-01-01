import { getPlayStartClock } from '../../domain/sim/clock';
import { SIM_TUNING } from '../../domain/sim/config';
import { startingYardsLeft } from '../../domain/sim/plays';
import type { GameSimulation, WinProbabilitySnap } from '../../types/sim';

export const currentWinProbabilitySnap = ({ driveState, possession }: GameSimulation): WinProbabilitySnap => {
  const { game, offense, overtimePossession } = possession;
  const { phase, tryTiming, fieldPosition, down, yardsLeft } = driveState;
  const position = phase === 'kickoff' ? SIM_TUNING.kickoffs.touchbackSpot : fieldPosition;
  return {
    clock: tryTiming
      ? getPlayStartClock(tryTiming)
      : overtimePossession !== null
        ? { period: 'overtime', round: game.overtime }
        : { period: 'regulation', quarter: game.quarter, secondsLeft: game.clockSecondsLeft },
    phase: phase === 'try' ? 'try' : 'scrimmage',
    scoreA: game.scoreA,
    scoreB: game.scoreB,
    possession: offense.id === game.teamA.id ? 'A' : 'B',
    fieldPosition: position,
    down,
    yardsToGo: phase === 'kickoff' ? startingYardsLeft(position) : yardsLeft,
  };
};
