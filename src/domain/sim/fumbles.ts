import type { PlayRecord } from '../../types/db';

export const isRushingFumble = (result: PlayRecord['result']) =>
  result === 'fumble' || result === 'fumble recovered by offense';
