import type { PlayRecord } from '../../types/db';
import type { WinProbabilitySnap } from '../../types/sim';
import { getPlayStartClock, SECONDS_PER_QUARTER, totalSecondsLeft } from './clock';
import { SIM_TUNING } from './config';
import { startingYardsLeft } from './plays';
import { isDefensiveReturnTry } from './returns';

type SnapshotPlay = Pick<
  PlayRecord,
  'call' | 'timing' | 'scoreA' | 'scoreB' | 'startingFP' | 'down' | 'yardsLeft'
>;

export const winProbabilitySnapForPlay = (
  teamAId: number,
  drive: { offenseId: number; result: string },
  play: SnapshotPlay,
): WinProbabilitySnap => {
  const offenseIsA = drive.offenseId === teamAId;
  const kickoff = play.call.kind === 'kickoff';
  const fieldPosition = kickoff ? SIM_TUNING.kickoffs.touchbackSpot : play.startingFP;
  return {
    phase: play.timing.kind === 'try' ? 'try' : 'scrimmage',
    clock: getPlayStartClock(play.timing),
    scoreA: play.scoreA,
    scoreB: play.scoreB,
    possession: offenseIsA !== isDefensiveReturnTry(drive.result, play.call) ? 'A' : 'B',
    fieldPosition,
    down: play.down,
    yardsToGo: kickoff ? startingYardsLeft(fieldPosition) : play.yardsLeft,
  };
};

export type WinProbabilityModel = {
  regulation: { full: number[] };
  overtime: {
    first: number[];
    second: number[];
    shootout: { first: number; replyAfterMiss: number; replyAfterMake: number };
  };
};

const remainingSeconds = (state: WinProbabilitySnap) => state.clock.period === 'regulation'
  ? totalSecondsLeft({ ...state.clock, clockRunning: false })
  : 0;

const baselineFeatures = ['pregameStrength', 'scoreMargin'] as const;
export const featureNames = [
  ...baselineFeatures, 'possession', 'fieldPosition', 'down', 'distance', 'pendingTry',
] as const;
export const baselineFeatureCount = baselineFeatures.length;

export const featuresForState = (pregameProbability: number, state: WinProbabilitySnap) => {
  const prior = Math.min(0.999, Math.max(0.001, pregameProbability));
  const timeFraction = (remainingSeconds(state) + 120) / (4 * SECONDS_PER_QUARTER + 120);
  const overtime = state.clock.period === 'overtime';
  const urgency = overtime ? 1 : 1 / Math.sqrt(timeFraction);
  const possession = state.possession === 'A' ? 1 : -1;
  const scrimmage = state.phase === 'scrimmage';

  return [
    Math.log(prior / (1 - prior)) * (overtime ? 1 : Math.sqrt(timeFraction)),
    (state.scoreA - state.scoreB) / (overtime ? 7 : 14) * urgency,
    possession * urgency / (overtime ? 1 : 4),
    scrimmage ? possession * (state.fieldPosition - 50) / 50 * urgency / 4 : 0,
    scrimmage ? possession * (state.down - 1) / 3 * urgency / 4 : 0,
    scrimmage ? possession * (Math.min(state.yardsToGo, 25) - 10) / 15 * urgency / 4 : 0,
    scrimmage ? 0 : possession * urgency / (overtime ? 1 : 4),
  ];
};

const logistic = (value: number) => 1 / (1 + Math.exp(-value));

export const predict = (coefficients: number[], features: number[]) =>
  logistic(coefficients.reduce((sum, coefficient, index) => sum + coefficient * features[index], 0));

export const possessionFeatureNames = [
  'intercept', 'pregameStrength', 'scoreMargin', 'fieldPosition',
  'down', 'distance', 'pendingTry', 'mandatoryTwoPoint',
] as const;

const priorLogOdds = (pregameProbability: number) => {
  const prior = Math.min(0.999, Math.max(0.001, pregameProbability));
  return Math.log(prior / (1 - prior));
};

export const possessionFeatures = (prior: number, state: WinProbabilitySnap) => [
  1,
  priorLogOdds(prior),
  (state.scoreA - state.scoreB) / 7,
  state.phase === 'scrimmage' ? (state.fieldPosition - 75) / 25 : 0,
  state.phase === 'scrimmage' ? (state.down - 1) / 3 : 0,
  state.phase === 'scrimmage' ? (Math.min(state.yardsToGo, 25) - 10) / 15 : 0,
  Number(state.phase === 'try'),
  Number(state.clock.period === 'overtime' && state.clock.round === 2),
];

const predictOvertime = (
  coefficients: WinProbabilityModel['overtime'],
  prior: number,
  state: WinProbabilitySnap,
) => {
  if (state.clock.period !== 'overtime') throw new Error('Expected an overtime state.');
  if (state.clock.round <= 2) {
    return predict(state.possession === 'A' ? coefficients.first : coefficients.second, possessionFeatures(prior, state));
  }

  // A goes first each round. If both teams convert or both miss, they repeat.
  // The eventual win chance at the start is the chance A wins a decisive round.
  const { first: makesA, replyAfterMiss: makesBAfterMiss, replyAfterMake: makesBAfterMake } = coefficients.shootout;
  const winRoundA = makesA * (1 - makesBAfterMake);
  const winRoundB = (1 - makesA) * makesBAfterMiss;
  const start = winRoundA / (winRoundA + winRoundB);
  if (state.possession === 'A') return start;
  return state.scoreA > state.scoreB
    ? (1 - makesBAfterMake) + makesBAfterMake * start
    : (1 - makesBAfterMiss) * start;
};

export const estimateWinProbability = (model: WinProbabilityModel, prior: number, state: WinProbabilitySnap) =>
  state.clock.period === 'overtime'
    ? predictOvertime(model.overtime, prior, state)
    : predict(model.regulation.full, featuresForState(prior, state));
