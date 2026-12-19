import type { PlayerRecord } from '../types/db';
import type { PlayerProgressionProjection } from '../types/roster';

export const projectPlayerProgression = (
  player: PlayerRecord,
  completedYear: number,
): PlayerProgressionProjection | null => {
  if (player.redshirtSeason === completedYear) {
    return { status: 'returning', projectedClass: player.year, projectedRating: player.rating };
  }
  if (player.year === 'sr') return { status: 'departing' };
  if (player.year === 'fr') {
    return {
      status: 'returning',
      projectedClass: 'so',
      projectedRating: player.rating_so,
    };
  }
  if (player.year === 'so') {
    return {
      status: 'returning',
      projectedClass: 'jr',
      projectedRating: player.rating_jr,
    };
  }
  return {
    status: 'returning',
    projectedClass: 'sr',
    projectedRating: player.rating_sr,
  };
};

export const assignSeasonRedshirts = (players: PlayerRecord[], year: number) => {
  for (const player of players) {
    if (!player.starter && player.redshirtSeason === null) player.redshirtSeason = year;
  }
};

export const applyProgression = (players: PlayerRecord[], completedYear: number) => {
  for (let index = players.length - 1; index >= 0; index -= 1) {
    const player = players[index];
    const projection = projectPlayerProgression(player, completedYear);
    if (!projection) continue;
    if (projection.status === 'departing') {
      players.splice(index, 1);
      continue;
    }

    player.year = projection.projectedClass;
    player.rating = projection.projectedRating;
  }
};
