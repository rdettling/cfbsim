import type { PlayerRecord } from './db';
import type { ScheduleGame } from './domain';

export type PlayerStatCategory =
  | 'passing'
  | 'rushing'
  | 'receiving'
  | 'kicking'
  | 'punting'
  | 'defense'
  | 'participation';

export type PlayerStatKey =
  | 'pass_completions'
  | 'pass_attempts'
  | 'completion_percentage'
  | 'pass_yards'
  | 'pass_touchdowns'
  | 'pass_interceptions'
  | 'passer_rating'
  | 'adjusted_pass_yards_per_attempt'
  | 'sacks_taken'
  | 'sack_yards_lost'
  | 'sack_percent'
  | 'rush_attempts'
  | 'rush_yards'
  | 'yards_per_rush'
  | 'rush_touchdowns'
  | 'fumbles'
  | 'receiving_catches'
  | 'receiving_targets'
  | 'catch_percent'
  | 'receiving_yards'
  | 'yards_per_rec'
  | 'receiving_touchdowns'
  | 'field_goals_made'
  | 'field_goals_attempted'
  | 'field_goal_percent'
  | 'extra_points_made'
  | 'extra_points_attempted'
  | 'extra_point_percent'
  | 'points'
  | 'punts'
  | 'punt_yards'
  | 'punt_touchbacks'
  | 'punt_average'
  | 'tackles'
  | 'sacks'
  | 'interceptions'
  | 'fumbles_forced'
  | 'fumbles_recovered';

export type PlayerStatValues = Partial<Record<PlayerStatKey, number>>;

export interface PlayerCareerSeason {
  classYear: PlayerRecord['year'];
  hasRedshirted: boolean;
  rating: number;
  games: number;
  stats: PlayerStatValues;
}

export interface PlayerGameLog {
  game: ScheduleGame;
  stats: PlayerStatValues;
}
