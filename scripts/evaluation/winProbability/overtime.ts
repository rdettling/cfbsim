import { possessionFeatureNames, possessionFeatures } from '../../../src/domain/sim/winProbability';
import { fitLogistic, type Sample } from './model';
import type { WinProbabilityGame } from './snapshots';

const emptyConversionCount = () => ({ attempts: 0, makes: 0 });

export const createOvertimeSamples = () => ({
  first: [] as Sample[],
  second: [] as Sample[],
  shootout: {
    first: emptyConversionCount(),
    replyAfterMiss: emptyConversionCount(),
    replyAfterMake: emptyConversionCount(),
  },
});

export const addOvertimeSamples = (samples: ReturnType<typeof createOvertimeSamples>, game: WinProbabilityGame) => {
  const { states, pregameWinProbabilityA: prior, eventualWinner } = game;
  for (const [index, state] of states.entries()) {
    if (state.phase === 'final' || state.clock.period !== 'overtime') continue;
    if (state.clock.round <= 2) {
      const possession = state.possession === 'A' ? samples.first : samples.second;
      possession.push({ features: possessionFeatures(prior, state), winnerA: Number(eventualWinner === 'A') });
      continue;
    }
    const next = states[index + 1];
    const scoreKey = state.possession === 'A' ? 'scoreA' : 'scoreB';
    const points = next[scoreKey] - state[scoreKey];
    if (state.phase !== 'try' || (points !== 0 && points !== 2)) {
      throw new Error(`Game ${game.gameId} has an invalid shootout attempt.`);
    }
    const position = state.possession === 'A' ? 'first' : state.scoreA > state.scoreB ? 'replyAfterMake' : 'replyAfterMiss';
    samples.shootout[position].attempts++;
    samples.shootout[position].makes += Number(points === 2);
  }
};

// One prior make and miss keep the estimate finite in small training samples.
const conversionRate = ({ attempts, makes }: ReturnType<typeof emptyConversionCount>) =>
  (makes + 1) / (attempts + 2);

export const fitOvertime = (samples: ReturnType<typeof createOvertimeSamples>) => ({
  first: fitLogistic(samples.first, possessionFeatureNames.length),
  second: fitLogistic(samples.second, possessionFeatureNames.length),
  shootout: {
    first: conversionRate(samples.shootout.first),
    replyAfterMiss: conversionRate(samples.shootout.replyAfterMiss),
    replyAfterMake: conversionRate(samples.shootout.replyAfterMake),
  },
});
