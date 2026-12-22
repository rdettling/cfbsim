import { closeSync, mkdirSync, mkdtempSync, openSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { runSeasonCorpus } from './evaluation/shared/seasonCorpus';
import { loadSeasonCorpusData } from './evaluation/shared/seasonCorpusData';
import { buildWinProbabilityGame } from './evaluation/winProbability/snapshots';

const START_YEAR = 2026;
const PROFILES = {
  smoke: { trainingSeasons: 1, validationSeasons: 1, overtimeOnly: false },
  iterate: { trainingSeasons: 5, validationSeasons: 1, overtimeOnly: false },
  overtime: { trainingSeasons: 30, validationSeasons: 12, overtimeOnly: true },
};

const { values } = parseArgs({
  options: {
    profile: { type: 'string', default: 'smoke' },
    seed: { type: 'string', default: '20260822' },
    output: { type: 'string', default: '.artifacts/win-probability' },
  },
});
const profile = values.profile;
if (profile !== 'smoke' && profile !== 'iterate' && profile !== 'overtime') {
  throw new Error('--profile must be smoke, iterate, or overtime.');
}
const { trainingSeasons, validationSeasons, overtimeOnly } = PROFILES[profile];
const seeds = trainingSeasons + validationSeasons;
const seed = Number(values.seed);
if (!/^\d+$/.test(values.seed) || seed + seeds - 1 > 0xffff_ffff) {
  throw new Error('--seed must allow all consecutive season seeds within the unsigned 32-bit range.');
}
if (!values.output.trim()) throw new Error('--output must be a nonempty path.');

const data = loadSeasonCorpusData(START_YEAR);
const outputRoot = resolve(values.output);
mkdirSync(outputRoot, { recursive: true });
const output = mkdtempSync(join(outputRoot, 'run-'));
const corpusFile = 'games.jsonl';
const counts = {
  training: { games: 0, snapStates: 0, overtimeGames: 0 },
  validation: { games: 0, snapStates: 0, overtimeGames: 0 },
};

try {
  const file = openSync(join(output, corpusFile), 'wx');
  try {
    runSeasonCorpus(data, { seed, seeds, seasons: 1, startYear: START_YEAR }, {
      onGameComplete: ({ rootSeed, sample, game, detail }) => {
        if (overtimeOnly && game.overtime === 0) return;
        const split = sample < validationSeasons ? 'validation' : 'training';
        const record = buildWinProbabilityGame(game, detail);
        writeFileSync(file, `${JSON.stringify({ rootSeed, split, ...record })}\n`);
        counts[split].games += 1;
        counts[split].snapStates += record.states.length - 1;
        counts[split].overtimeGames += Number(game.overtime > 0);
      },
    });
  } finally {
    closeSync(file);
  }

  if (Object.values(counts).some(split => split.games === 0 || split.snapStates === 0)) {
    throw new Error('Both dataset splits must contain games and snap states.');
  }

  const summary = {
    profile,
    seed,
    startYear: START_YEAR,
    corpusFile,
    training: { ...counts.training, seeds: Array.from({ length: trainingSeasons }, (_, i) => seed + validationSeasons + i) },
    validation: { ...counts.validation, seeds: Array.from({ length: validationSeasons }, (_, i) => seed + i) },
    reproduce: `npm run eval:win-probability -- --profile ${profile} --seed ${seed}`,
  };
  writeFileSync(join(output, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);
  console.log(JSON.stringify({ output, ...summary }, null, 2));
} catch (error) {
  rmSync(output, { recursive: true, force: true });
  throw error;
}
