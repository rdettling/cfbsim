import type { PlayerStatTotals } from '../../types/db';

export const EMPTY_PLAYER_STAT_TOTALS: Readonly<PlayerStatTotals> = Object.freeze({
  pass_yards: 0,
  pass_attempts: 0,
  pass_completions: 0,
  pass_touchdowns: 0,
  pass_interceptions: 0,
  sacks_taken: 0,
  sack_yards_lost: 0,
  rush_yards: 0,
  rush_attempts: 0,
  rush_touchdowns: 0,
  receiving_yards: 0,
  receiving_catches: 0,
  receiving_targets: 0,
  receiving_touchdowns: 0,
  fumbles: 0,
  tackles: 0,
  sacks: 0,
  interceptions: 0,
  fumbles_forced: 0,
  fumbles_recovered: 0,
  field_goals_made: 0,
  field_goals_attempted: 0,
  extra_points_made: 0,
  extra_points_attempted: 0,
  punts: 0,
  punt_yards: 0,
  punt_touchbacks: 0,
});

export const PLAYER_STAT_KEYS = Object.keys(EMPTY_PLAYER_STAT_TOTALS) as Array<keyof PlayerStatTotals>;

const SIGNED_STAT_KEYS = new Set<keyof PlayerStatTotals>([
  'pass_yards',
  'rush_yards',
  'receiving_yards',
]);

export const isPlayerStatValue = (key: keyof PlayerStatTotals, value: unknown) =>
  typeof value === 'number' && Number.isInteger(value) && (value >= 0 || SIGNED_STAT_KEYS.has(key));
