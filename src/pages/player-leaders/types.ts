import type {
  PlayerStatsKey,
  PlayerStatsValues,
  SortDirection,
} from '../../types/stats';
import type { PlayerLeaderboardColumn } from './config';

export type PlayerLeaderboardDisplayRow = {
  id: number;
  first: string;
  last: string;
  pos: string;
  team: string;
  gamesPlayed: number;
  stats: PlayerStatsValues;
  rank: number;
};

export type PlayerLeadersViewProps = {
  rows: PlayerLeaderboardDisplayRow[];
  columns: PlayerLeaderboardColumn[];
  sortKey: PlayerStatsKey;
  sortDirection: SortDirection;
  onSort: (key: PlayerStatsKey) => void;
  onTeamClick: (teamName: string) => void;
};
