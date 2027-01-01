import type {
  SortDirection,
  PlayerStatsKey,
  PlayerStatsValues,
} from '../../types/stats';
import type { TeamPlayerStatColumn } from './config';

export type TeamPlayerDisplayRow = {
  id: number;
  first: string;
  last: string;
  pos: string;
  stats: PlayerStatsValues;
};

export type TeamPlayerStatsViewProps = {
  rows: TeamPlayerDisplayRow[];
  columns: TeamPlayerStatColumn[];
  sortKey: PlayerStatsKey;
  sortDirection: SortDirection;
  onSort: (key: PlayerStatsKey) => void;
};
