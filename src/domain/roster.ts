import type { PlayerRecord } from '../types/db';
import type { PlayerProgressionProjection, RosterProgressionReport } from '../types/roster';

export const projectPlayerProgression = (
  player: PlayerRecord,
  completedYear: number,
  allowRedshirt = true,
): PlayerProgressionProjection => {
  if (allowRedshirt && !player.starter && player.redshirtSeason === null) {
    return {
      status: 'returning',
      projectedClass: player.year,
      projectedRating: player.rating,
      redshirtSeason: completedYear,
    };
  }
  const { redshirtSeason } = player;
  if (player.year === 'sr') return { status: 'departing' };
  if (player.year === 'fr') {
    return {
      status: 'returning',
      projectedClass: 'so',
      projectedRating: player.rating_so,
      redshirtSeason,
    };
  }
  if (player.year === 'so') {
    return {
      status: 'returning',
      projectedClass: 'jr',
      projectedRating: player.rating_jr,
      redshirtSeason,
    };
  }
  return {
    status: 'returning',
    projectedClass: 'sr',
    projectedRating: player.rating_sr,
    redshirtSeason,
  };
};

export const applyProgression = (
  players: PlayerRecord[],
  completedYear: number,
  allowRedshirt: (player: PlayerRecord) => boolean = () => true,
) => {
  for (let index = players.length - 1; index >= 0; index -= 1) {
    const player = players[index];
    const projection = projectPlayerProgression(player, completedYear, allowRedshirt(player));
    if (projection.status === 'departing') {
      players.splice(index, 1);
      continue;
    }

    player.year = projection.projectedClass;
    player.rating = projection.projectedRating;
    player.redshirtSeason = projection.redshirtSeason;
  }
};

export const buildRosterProgressionReport = (
  players: PlayerRecord[],
  teamId: number,
  year: number,
): RosterProgressionReport => {
  const report: RosterProgressionReport = { year, returning: [], departing: [] };
  for (const player of players) {
    if (player.teamId !== teamId) continue;
    const projection = projectPlayerProgression(player, year - 1);
    const before = {
      id: player.id,
      first: player.first,
      last: player.last,
      position: player.pos,
      currentRating: player.rating,
      hasRedshirted: player.redshirtSeason !== null,
    };
    if (projection.status === 'departing') {
      report.departing.push({ ...before, currentClass: 'sr' });
    } else {
      report.returning.push({
        ...before,
        currentClass: player.year,
        projectedClass: projection.projectedClass,
        projectedHasRedshirted: projection.redshirtSeason !== null,
        projectedRating: projection.projectedRating,
        ratingChange: projection.projectedRating - player.rating,
      });
    }
  }
  return report;
};
