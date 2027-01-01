import type {
  PlayerStatsCategory,
  PlayerStatsKey,
  PassingStats,
  ReceivingStats,
  RushingStats,
} from '../../types/stats';

export type PlayerLeaderboardColumn = {
  key: PlayerStatsKey;
  label: string;
  mobileLabel: string;
  format?: 'integer' | 'decimal' | 'percent';
};

const passingColumns = [
  { key: 'att', label: 'ATT', mobileLabel: 'Attempts', format: 'integer' },
  { key: 'cmp', label: 'CMP', mobileLabel: 'Completions', format: 'integer' },
  { key: 'yards', label: 'YDS', mobileLabel: 'Passing yards', format: 'integer' },
  { key: 'td', label: 'TD', mobileLabel: 'Touchdowns', format: 'integer' },
  { key: 'int', label: 'INT', mobileLabel: 'Interceptions', format: 'integer' },
  { key: 'sacks_taken', label: 'SK', mobileLabel: 'Sacks taken', format: 'integer' },
  { key: 'sack_yards_lost', label: 'SK YDS', mobileLabel: 'Yards lost on sacks', format: 'integer' },
  { key: 'sack_percent', label: 'SK%', mobileLabel: 'Sack rate', format: 'percent' },
  { key: 'pct', label: 'PCT', mobileLabel: 'Completion %', format: 'percent' },
  { key: 'passer_rating', label: 'RTG', mobileLabel: 'Passer rating', format: 'decimal' },
  { key: 'adjusted_pass_yards_per_attempt', label: 'AY/A', mobileLabel: 'Adjusted yards / attempt', format: 'decimal' },
  { key: 'yards_per_game', label: 'Y/G', mobileLabel: 'Yards / game', format: 'decimal' },
] satisfies Array<PlayerLeaderboardColumn & { key: keyof PassingStats }>;

const rushingColumns = [
  { key: 'att', label: 'ATT', mobileLabel: 'Attempts', format: 'integer' },
  { key: 'yards', label: 'YDS', mobileLabel: 'Rushing yards', format: 'integer' },
  { key: 'td', label: 'TD', mobileLabel: 'Touchdowns', format: 'integer' },
  { key: 'fumbles', label: 'FUM', mobileLabel: 'Fumbles', format: 'integer' },
  { key: 'yards_per_rush', label: 'AVG', mobileLabel: 'Yards / carry', format: 'decimal' },
  { key: 'yards_per_game', label: 'Y/G', mobileLabel: 'Yards / game', format: 'decimal' },
] satisfies Array<PlayerLeaderboardColumn & { key: keyof RushingStats }>;

const receivingColumns = [
  { key: 'rec', label: 'REC', mobileLabel: 'Receptions', format: 'integer' },
  { key: 'targets', label: 'TGT', mobileLabel: 'Targets', format: 'integer' },
  { key: 'catch_percent', label: 'CATCH%', mobileLabel: 'Catch rate', format: 'percent' },
  { key: 'yards', label: 'YDS', mobileLabel: 'Receiving yards', format: 'integer' },
  { key: 'td', label: 'TD', mobileLabel: 'Touchdowns', format: 'integer' },
  { key: 'yards_per_rec', label: 'AVG', mobileLabel: 'Yards / reception', format: 'decimal' },
  { key: 'yards_per_game', label: 'Y/G', mobileLabel: 'Yards / game', format: 'decimal' },
] satisfies Array<PlayerLeaderboardColumn & { key: keyof ReceivingStats }>;

export const PLAYER_LEADER_COLUMNS: Record<PlayerStatsCategory, PlayerLeaderboardColumn[]> = {
  passing: passingColumns,
  rushing: rushingColumns,
  receiving: receivingColumns,
  defense: [
    { key: 'tackles', label: 'TKL', mobileLabel: 'Tackles' },
    { key: 'sacks', label: 'SACK', mobileLabel: 'Sacks' },
    { key: 'interceptions', label: 'INT', mobileLabel: 'Interceptions' },
    { key: 'fumbles_forced', label: 'FF', mobileLabel: 'Fumbles forced' },
    { key: 'fumbles_recovered', label: 'FR', mobileLabel: 'Fumbles recovered' },
  ],
  kicking: [
    { key: 'field_goals_made', label: 'FGM', mobileLabel: 'Field goals made' },
    { key: 'field_goals_attempted', label: 'FGA', mobileLabel: 'Field goal attempts' },
    { key: 'field_goal_percent', label: 'FG%', mobileLabel: 'Field goal %', format: 'percent' },
    { key: 'extra_points_made', label: 'XPM', mobileLabel: 'Extra points made' },
    { key: 'extra_points_attempted', label: 'XPA', mobileLabel: 'Extra point attempts' },
    { key: 'extra_point_percent', label: 'XP%', mobileLabel: 'Extra point %', format: 'percent' },
    { key: 'points', label: 'PTS', mobileLabel: 'Kicking points' },
  ],
  punting: [
    { key: 'punts', label: 'PUNTS', mobileLabel: 'Punts' },
    { key: 'punt_yards', label: 'YDS', mobileLabel: 'Gross yards' },
    { key: 'punt_average', label: 'AVG', mobileLabel: 'Gross yards / punt', format: 'decimal' },
    { key: 'punt_touchbacks', label: 'TB', mobileLabel: 'Touchbacks' },
  ],
};

export const DEFAULT_PLAYER_LEADER_SORT: Record<PlayerStatsCategory, PlayerStatsKey> = {
  passing: 'adjusted_pass_yards_per_attempt',
  rushing: 'yards_per_game',
  receiving: 'yards_per_game',
  defense: 'tackles',
  kicking: 'points',
  punting: 'punt_average',
};

export const CATEGORY_LABELS: Record<PlayerStatsCategory, string> = {
  passing: 'Passing',
  rushing: 'Rushing',
  receiving: 'Receiving',
  defense: 'Defense',
  kicking: 'Kicking',
  punting: 'Punting',
};

export const formatPlayerLeaderboardStat = (value: number, column: PlayerLeaderboardColumn) => {
  if (column.format === 'percent') return `${value.toFixed(1)}%`;
  if (column.format === 'integer') return value.toLocaleString();
  return value.toFixed(1);
};
