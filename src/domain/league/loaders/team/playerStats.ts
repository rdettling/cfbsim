import type { GameLogRecord, PlayerSeasonStats, PlayerStatTotals } from '../../../../types/db';
import type {
  PlayerCareerSeason,
  PlayerGameLog,
  PlayerStatCategory,
  PlayerStatValues,
} from '../../../../types/player';
import {
  buildDefenseStats,
  buildKickingStats,
  buildPassingStats,
  buildPuntingStats,
  buildReceivingStats,
  buildRushingStats,
} from '../../utils/stats/playerAggregates';

export const getPlayerStatCategory = (position: string): PlayerStatCategory => {
  if (position === 'qb') return 'passing';
  if (position === 'rb') return 'rushing';
  if (position === 'wr' || position === 'te') return 'receiving';
  if (position === 'k') return 'kicking';
  if (position === 'p') return 'punting';
  if (['dl', 'lb', 'cb', 's'].includes(position)) return 'defense';
  return 'participation';
};

const rushingStats = (totals: PlayerStatTotals, games: number): PlayerStatValues => {
  const stats = buildRushingStats(totals, games);
  return {
    rush_attempts: stats.att,
    rush_yards: stats.yards,
    rush_touchdowns: stats.td,
    yards_per_rush: stats.yards_per_rush,
    fumbles: stats.fumbles,
  };
};

const receivingStats = (totals: PlayerStatTotals, games: number): PlayerStatValues => {
  const stats = buildReceivingStats(totals, games);
  return {
    receiving_catches: stats.rec,
    receiving_targets: stats.targets,
    catch_percent: stats.catch_percent,
    receiving_yards: stats.yards,
    yards_per_rec: stats.yards_per_rec,
    receiving_touchdowns: stats.td,
  };
};

const projectPositionStats = (
  position: string,
  totals: PlayerStatTotals,
  games: number,
): PlayerStatValues => {
  switch (getPlayerStatCategory(position)) {
    case 'passing': {
      const stats = buildPassingStats(totals, games);
      return {
        pass_completions: stats.cmp,
        pass_attempts: stats.att,
        completion_percentage: stats.pct,
        pass_yards: stats.yards,
        pass_touchdowns: stats.td,
        pass_interceptions: stats.int,
        passer_rating: stats.passer_rating,
        adjusted_pass_yards_per_attempt: stats.adjusted_pass_yards_per_attempt,
        sacks_taken: stats.sacks_taken,
        sack_yards_lost: stats.sack_yards_lost,
        sack_percent: stats.sack_percent,
        ...rushingStats(totals, games),
      };
    }
    case 'rushing':
      return { ...rushingStats(totals, games), ...receivingStats(totals, games) };
    case 'receiving':
      return receivingStats(totals, games);
    case 'kicking':
      return buildKickingStats(totals);
    case 'punting':
      return buildPuntingStats(totals);
    case 'defense':
      return buildDefenseStats(totals);
    case 'participation':
      return {};
  }
};

export const getPositionStats = (
  season: PlayerSeasonStats,
  hasRedshirted: boolean,
): PlayerCareerSeason => ({
  classYear: season.classYear,
  hasRedshirted,
  rating: season.rating,
  games: season.games,
  stats: projectPositionStats(season.position, season, season.games),
});

export const getPositionGameLog = (
  position: string,
  log: GameLogRecord,
  game: PlayerGameLog['game'],
): PlayerGameLog => ({
  game,
  stats: projectPositionStats(position, log, 1),
});
