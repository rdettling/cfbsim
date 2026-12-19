import { assignSeasonRedshirts } from '../../../src/domain/roster';
import type { PlayerRecord } from '../../../src/types/db';

export type RedshirtPolicy = 'all' | 'freshmen';

export const canRedshirt = (player: PlayerRecord, policy: RedshirtPolicy) =>
  policy === 'all' || player.year === 'fr';

export const assignEvaluationRedshirts = (players: PlayerRecord[], year: number, policy: RedshirtPolicy) =>
  assignSeasonRedshirts(players.filter(player => canRedshirt(player, policy)), year);

export const startSeniorQuarterback = (
  players: PlayerRecord[],
  teamId: number,
  policy: RedshirtPolicy,
) => {
  const quarterbacks = players.filter(player =>
    player.teamId === teamId && player.pos === 'qb',
  );
  const starter = quarterbacks.find(player => player.starter);
  if (
    !starter || starter.year === 'sr' ||
    starter.redshirtSeason !== null || !canRedshirt(starter, policy)
  ) return;

  // Model a user willing to trade up to five QB rating points to defer eligibility.
  const senior = quarterbacks.filter(player =>
    player.year === 'sr' && player.rating >= starter.rating - 5,
  )
    .sort((left, right) => right.rating - left.rating || left.id - right.id)[0];
  if (!senior) return;
  starter.starter = false;
  senior.starter = true;
  return { starterId: senior.id, deferredId: starter.id, ratingCost: starter.rating - senior.rating };
};
