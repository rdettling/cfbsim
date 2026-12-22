import { createReadStream, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';
import {
  baselineFeatureCount, estimateWinProbability, featureNames, featuresForState, possessionFeatureNames, predict,
} from '../src/domain/sim/winProbability';
import { fitLogistic, type Sample } from './evaluation/winProbability/model';
import {
  addOvertimeSamples, createOvertimeSamples, fitOvertime,
} from './evaluation/winProbability/overtime';
import {
  buildExampleCharts, evaluateSlice, isLateClose, type PredictedGame,
} from './evaluation/winProbability/report';
import type { WinProbabilityGame } from './evaluation/winProbability/snapshots';

type CorpusGame = WinProbabilityGame & {
  rootSeed: number;
  split: 'training' | 'validation';
};

const { values } = parseArgs({
  options: { input: { type: 'string' }, 'overtime-input': { type: 'string' }, output: { type: 'string' } },
});
if (!values.input?.trim()) throw new Error('--input must point to an exported games.jsonl file.');
if (values.output !== undefined && !values.output.trim()) throw new Error('--output must be a nonempty path.');
const input = resolve(values.input);
const overtimeInput = values['overtime-input'] ? resolve(values['overtime-input']) : input;
const outputRoot = resolve(values.output ?? dirname(input));

const training: Record<'regulation' | 'overtime', Sample[]> = { regulation: [], overtime: [] };
const overtimeTraining = createOvertimeSamples();
const validation: CorpusGame[] = [];
const overtimeValidation: CorpusGame[] = [];
const seedSplits = new Map<number, CorpusGame['split']>();
const gameKeys = new Set<string>();
const counts = { training: 0, validation: 0 };
let overtimeTrainingGames = 0;
for (const path of new Set([input, overtimeInput])) {
  const lines = createInterface({ input: createReadStream(path), crlfDelay: Infinity });
  for await (const line of lines) {
    const game = JSON.parse(line) as CorpusGame;
    const { rootSeed, gameId, split, states, pregameWinProbabilityA, eventualWinner } = game;
    const final = Array.isArray(states) ? states.at(-1) : undefined;
    if (!Number.isInteger(rootSeed) || !Number.isInteger(gameId)
      || (split !== 'training' && split !== 'validation') || (eventualWinner !== 'A' && eventualWinner !== 'B')
      || !Number.isFinite(pregameWinProbabilityA) || pregameWinProbabilityA < 0 || pregameWinProbabilityA > 1
      || !Array.isArray(states) || states.length < 2 || final?.phase !== 'final') {
      throw new Error(`Invalid exported game ${gameId}.`);
    }
    const previousSplit = seedSplits.get(rootSeed);
    if (previousSplit && previousSplit !== split) throw new Error(`Seed ${rootSeed} appears in both splits.`);
    seedSplits.set(rootSeed, split);
    const key = `${rootSeed}:${game.year}:${gameId}`;
    if (gameKeys.has(key)) throw new Error(`Duplicate exported game ${key}.`);
    gameKeys.add(key);
    const useRegulation = path === input;
    const useOvertime = path === overtimeInput && final.overtime > 0;
    if (useRegulation) counts[split]++;
    if (split === 'validation') {
      if (useRegulation) validation.push(game);
      if (useOvertime) overtimeValidation.push(game);
      continue;
    }
    if (useOvertime) {
      addOvertimeSamples(overtimeTraining, game);
      overtimeTrainingGames++;
    }
    // Opening probability comes from the preview. The final score is an outcome.
    for (const state of states.slice(1, -1)) {
      if (state.phase === 'final') throw new Error(`Unexpected final state in game ${gameId}.`);
      if (state.clock.period === 'regulation' ? !useRegulation : !useOvertime) continue;
      const features = featuresForState(pregameWinProbabilityA, state);
      if (!features.every(Number.isFinite)) throw new Error(`Invalid features in game ${gameId}.`);
      training[state.clock.period].push({ features, winnerA: Number(eventualWinner === 'A') });
    }
  }
}

if (counts.training === 0 || counts.validation === 0 || overtimeValidation.length === 0) {
  throw new Error('Both splits must contain games, including an overtime holdout.');
}
const fit = (samples: Sample[]) => ({
  baseline: fitLogistic(samples, baselineFeatureCount),
  full: fitLogistic(samples, featureNames.length),
});
const coefficients = { regulation: fit(training.regulation), overtime: fit(training.overtime) };
const overtimeCoefficients = fitOvertime(overtimeTraining);
const candidate = { regulation: coefficients.regulation, overtime: overtimeCoefficients };
const predictGame = ({ rootSeed, gameId, teamAId, teamBId, pregameWinProbabilityA, eventualWinner, states }: CorpusGame, useOriginalOvertime = false): PredictedGame => {
  const final = states.at(-1);
  if (final?.phase !== 'final') throw new Error(`Game ${gameId} is missing its final state.`);
  const snaps = states.slice(0, -1).map((state, index) => {
    if (state.phase === 'final') throw new Error(`Unexpected final state in game ${gameId}.`);
    if (index === 0) return { state, baseline: pregameWinProbabilityA, full: pregameWinProbabilityA };
    const features = featuresForState(pregameWinProbabilityA, state);
    if (!features.every(Number.isFinite)) throw new Error(`Invalid features in game ${gameId}.`);
    const weights = coefficients[state.clock.period];
    return {
      state,
      baseline: predict(weights.baseline, features),
      full: useOriginalOvertime
        ? predict(weights.full, features)
        : estimateWinProbability(candidate, pregameWinProbabilityA, state),
    };
  });
  return { rootSeed, gameId, teamAId, teamBId, winnerA: Number(eventualWinner === 'A'), snaps, final };
};

const predicted = validation.map(game => predictGame(game));
const predictedOvertime = overtimeValidation.map(game => predictGame(game));
const originalOvertime = overtimeValidation.map(game => predictGame(game, true));
const isOvertime = (state: PredictedGame['snaps'][number]['state']) => state.clock.period === 'overtime';
const slices = {
  regulation: evaluateSlice(predicted, state => state.clock.period === 'regulation'),
  lateClose: evaluateSlice(predicted, isLateClose),
  overtime: evaluateSlice(predictedOvertime, isOvertime),
  overtimeOriginal: evaluateSlice(originalOvertime, isOvertime),
  overtimeFirstPossession: evaluateSlice(predictedOvertime, state => state.clock.period === 'overtime' && state.clock.round <= 2 && state.possession === 'A'),
  overtimeReply: evaluateSlice(predictedOvertime, state => state.clock.period === 'overtime' && state.clock.round <= 2 && state.possession === 'B'),
  overtimeShootout: evaluateSlice(predictedOvertime, state => state.clock.period === 'overtime' && state.clock.round >= 3),
};
const overtimeBySeed = Array.from(new Set(predictedOvertime.map(game => game.rootSeed)), rootSeed => {
  const previous = evaluateSlice(originalOvertime.filter(game => game.rootSeed === rootSeed), isOvertime);
  const current = evaluateSlice(predictedOvertime.filter(game => game.rootSeed === rootSeed), isOvertime);
  return {
    rootSeed,
    games: current.games,
    previousBrier: previous.full?.brier,
    revisedBrier: current.full?.brier,
  };
});
const report = {
  input,
  overtimeInput,
  training: {
    games: counts.training,
    regulationSnaps: training.regulation.length,
    overtimeSnaps: training.overtime.length,
    overtimeGames: overtimeTrainingGames,
    shootoutAttempts: Object.values(overtimeTraining.shootout).reduce((sum, position) => sum + position.attempts, 0),
  },
  validation: { games: counts.validation, ...slices, overtimeBySeed },
  seeds: {
    training: [...seedSplits.keys()].filter(seed => seedSplits.get(seed) === 'training'),
    validation: [...seedSplits.keys()].filter(seed => seedSplits.get(seed) === 'validation'),
  },
};

mkdirSync(outputRoot, { recursive: true });
const output = mkdtempSync(join(outputRoot, 'fit-'));
writeFileSync(join(output, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
writeFileSync(join(output, 'coefficients.json'), `${JSON.stringify({
  regulation: { featureNames, ...coefficients.regulation },
  overtime: { possessionFeatureNames, ...overtimeCoefficients },
}, null, 2)}\n`);
writeFileSync(join(output, 'examples.html'), buildExampleCharts(predicted, predictedOvertime));
const scorecard = Object.fromEntries(Object.entries(slices).map(([name, slice]) => [
  name,
  {
    games: slice.games,
    snaps: slice.snaps,
    baselineBrier: slice.baseline?.brier,
    fullBrier: slice.full?.brier,
    baselineLogLoss: slice.baseline?.logLoss,
    fullLogLoss: slice.full?.logLoss,
  },
]));
console.log(JSON.stringify({ output, training: report.training, scorecard }, null, 2));
