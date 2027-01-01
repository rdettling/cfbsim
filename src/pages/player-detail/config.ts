import type {
  PlayerStatCategory,
  PlayerStatKey,
  PlayerStatValues,
} from '../../types/player';

export type PlayerStatColumn = {
  key: PlayerStatKey;
  label: string;
  mobileLabel: string;
  format?: 'integer' | 'decimal' | 'percent';
  game?: boolean;
  primary?: boolean;
};

const rushingColumns: PlayerStatColumn[] = [
  { key: 'rush_attempts', label: 'CAR', mobileLabel: 'Carries', format: 'integer' },
  { key: 'rush_yards', label: 'RUSH', mobileLabel: 'Rushing yards', format: 'integer', primary: true },
  { key: 'yards_per_rush', label: 'YPC', mobileLabel: 'Yards / carry', format: 'decimal' },
  { key: 'rush_touchdowns', label: 'R TD', mobileLabel: 'Rushing TD', format: 'integer', primary: true },
  { key: 'fumbles', label: 'FUM', mobileLabel: 'Fumbles', format: 'integer' },
];

const receivingColumns: PlayerStatColumn[] = [
  { key: 'receiving_catches', label: 'REC', mobileLabel: 'Receptions', format: 'integer', primary: true },
  { key: 'receiving_targets', label: 'TGT', mobileLabel: 'Targets', format: 'integer' },
  { key: 'catch_percent', label: 'CATCH%', mobileLabel: 'Catch rate', format: 'percent' },
  { key: 'receiving_yards', label: 'REC YDS', mobileLabel: 'Receiving yards', format: 'integer', primary: true },
  { key: 'yards_per_rec', label: 'YPR', mobileLabel: 'Yards / reception', format: 'decimal' },
  { key: 'receiving_touchdowns', label: 'REC TD', mobileLabel: 'Receiving TD', format: 'integer', primary: true },
];

export const PLAYER_STAT_COLUMNS: Record<PlayerStatCategory, PlayerStatColumn[]> = {
  passing: [
    { key: 'pass_completions', label: 'CMP', mobileLabel: 'Completions', format: 'integer' },
    { key: 'pass_attempts', label: 'ATT', mobileLabel: 'Attempts', format: 'integer' },
    { key: 'completion_percentage', label: 'PCT', mobileLabel: 'Completion %', format: 'percent' },
    { key: 'pass_yards', label: 'YDS', mobileLabel: 'Passing yards', format: 'integer', primary: true },
    { key: 'pass_touchdowns', label: 'TD', mobileLabel: 'Passing TD', format: 'integer', primary: true },
    { key: 'pass_interceptions', label: 'INT', mobileLabel: 'Interceptions', format: 'integer', primary: true },
    { key: 'passer_rating', label: 'RTG', mobileLabel: 'Passer rating', format: 'decimal' },
    {
      key: 'adjusted_pass_yards_per_attempt',
      label: 'AY/A',
      mobileLabel: 'Adjusted yards / attempt',
      format: 'decimal',
      game: false,
    },
    { key: 'sacks_taken', label: 'SK', mobileLabel: 'Sacks taken', format: 'integer' },
    { key: 'sack_yards_lost', label: 'SK YDS', mobileLabel: 'Yards lost on sacks', format: 'integer' },
    { key: 'sack_percent', label: 'SK%', mobileLabel: 'Sack rate', format: 'percent' },
    ...rushingColumns,
  ],
  rushing: [...rushingColumns, ...receivingColumns],
  receiving: receivingColumns,
  kicking: [
    { key: 'field_goals_made', label: 'FGM', mobileLabel: 'Field goals made', format: 'integer', primary: true },
    { key: 'field_goals_attempted', label: 'FGA', mobileLabel: 'Field goals attempted', format: 'integer', primary: true },
    { key: 'field_goal_percent', label: 'FG%', mobileLabel: 'Field goal %', format: 'percent', primary: true },
    { key: 'extra_points_made', label: 'XPM', mobileLabel: 'Extra points made', format: 'integer' },
    { key: 'extra_points_attempted', label: 'XPA', mobileLabel: 'Extra point attempts', format: 'integer' },
    { key: 'extra_point_percent', label: 'XP%', mobileLabel: 'Extra point %', format: 'percent' },
    { key: 'points', label: 'PTS', mobileLabel: 'Kicking points', format: 'integer' },
  ],
  punting: [
    { key: 'punts', label: 'PUNTS', mobileLabel: 'Punts', format: 'integer', primary: true },
    { key: 'punt_yards', label: 'YDS', mobileLabel: 'Gross yards', format: 'integer', primary: true },
    { key: 'punt_average', label: 'AVG', mobileLabel: 'Gross yards / punt', format: 'decimal', primary: true },
    { key: 'punt_touchbacks', label: 'TB', mobileLabel: 'Touchbacks', format: 'integer' },
  ],
  defense: [
    { key: 'tackles', label: 'TKL', mobileLabel: 'Tackles', format: 'integer', primary: true },
    { key: 'sacks', label: 'SACK', mobileLabel: 'Sacks', format: 'integer', primary: true },
    { key: 'interceptions', label: 'INT', mobileLabel: 'Interceptions', format: 'integer', primary: true },
    { key: 'fumbles_forced', label: 'FF', mobileLabel: 'Fumbles forced', format: 'integer' },
    { key: 'fumbles_recovered', label: 'FR', mobileLabel: 'Fumbles recovered', format: 'integer' },
  ],
  participation: [],
};

export const getGameColumns = (category: PlayerStatCategory) =>
  PLAYER_STAT_COLUMNS[category].filter(column => column.game !== false);

export const getPrimaryGameColumns = (category: PlayerStatCategory) =>
  getGameColumns(category).filter(column => column.primary).slice(0, 3);

export const formatPlayerStat = (
  stats: PlayerStatValues,
  column: PlayerStatColumn
) => {
  const value = stats[column.key] ?? 0;
  if (column.format === 'percent') return `${value.toFixed(1)}%`;
  if (column.format === 'decimal') return value.toFixed(1);
  return value.toLocaleString();
};
