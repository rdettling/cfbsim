import { PLAYER_YEAR_LABELS } from '../../constants/player';
import type { PlayerRecord } from '../../types/db';

export const formatPlayerClass = (
  year: PlayerRecord['year'],
  hasRedshirted: boolean,
  format: 'full' | 'short' = 'full',
) => {
  const label = format === 'short' ? year.toUpperCase() : PLAYER_YEAR_LABELS[year];
  return hasRedshirted ? `${label} (RS)` : label;
};
