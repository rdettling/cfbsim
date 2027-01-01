import type { BallReturn, PlayCall, PlayRecord } from '../../types/db';
import type { RandomSource } from '../utils/random';

export const resolveBallReturn = (
  startFP: number,
  ordinaryYards: number,
  random: RandomSource,
  { breakawayProbability, breakawayMean }: {
    breakawayProbability: number;
    breakawayMean: number;
  },
): BallReturn => {
  const breakawayYards = random.next() < breakawayProbability
    ? -Math.log1p(-random.next()) * breakawayMean
    : 0;
  return {
    startFP,
    yards: Math.min(100 - startFP, Math.max(0, Math.round(ordinaryYards + breakawayYards))),
  };
};

export const returnScored = (ballReturn: BallReturn | null) =>
  ballReturn !== null && ballReturn.startFP + ballReturn.yards === 100;

export const isDefensiveReturnTouchdown = (play: Pick<PlayRecord, 'result' | 'return'>) =>
  (play.result === 'interception' || play.result === 'punt') && returnScored(play.return);

export const isDefensiveReturnTry = (driveResult: string, call: PlayCall) =>
  driveResult === 'defensive return touchdown' && call.kind === 'try';

export const isKickoffOnlyDrive = (plays: readonly { call: PlayCall }[]) =>
  plays[0]?.call.kind === 'kickoff' && plays.slice(1).every(play => play.call.kind === 'try');
