import type { KickoffAttempt } from '../../types/db';
import { createSeededRandom } from '../utils/random';
import { SIM_TUNING } from './config';
import { resolveBallReturn } from './returns';

export const kickoffYardLine = (afterSafety: boolean) => afterSafety ? 20 : 35;

export const isKickoffAttempt = (attempt: unknown): attempt is KickoffAttempt =>
  attempt === 'deep' || attempt === 'onside';

export const isOnsideKickResult = (result: string) =>
  result === 'onside kick recovered by kicking team' || result === 'onside kick recovered by receiving team';

export const resolveOnsideKick = (playId: number, kickFrom: number) => {
  const { recoveryProbability, minimumDistance, maximumDistance } = SIM_TUNING.kickoffs.onside;
  const random = createSeededRandom(playId).fork('onside-kick');
  return {
    spotFromKickingGoal: kickFrom + random.int(minimumDistance, maximumDistance),
    recoveredByKickingTeam: random.next() < recoveryProbability,
  };
};

export const resolveKickoffReturn = (playId: number) => {
  const tuning = SIM_TUNING.kickoffs;
  const random = createSeededRandom(playId).fork('kickoff');
  if (random.next() < tuning.touchbackRate) return null;
  return resolveBallReturn(
    random.int(tuning.catchMin, tuning.catchMax),
    random.int(tuning.returnMin, tuning.returnMax),
    random,
    tuning,
  );
};
