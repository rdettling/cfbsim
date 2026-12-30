import type { GameLogRecord } from './db';
import type { TeamAggregateTotals } from './stats';

import type { PlayoffConfiguration } from './domain';
import type { PlayoffGameSlot } from './league';

export interface SeasonPlayoffArchive {
  configuration: PlayoffConfiguration;
  seeds: number[];
  games: { natty: number } & Partial<Record<PlayoffGameSlot, number>>;
}

export interface SeasonConferenceChampion {
  conferenceName: string;
  teamId: number;
  championshipGameId: number | null;
}

export interface SeasonBowlArchive {
  gameId: number;
  name: string;
  tier: 'ny6' | 'other';
}

export interface SeasonPostseasonArchive {
  playoff: SeasonPlayoffArchive;
  conferenceChampions: SeasonConferenceChampion[];
  bowls: SeasonBowlArchive[];
}

export interface SeasonAwardWinner {
  categorySlug: string;
  playerId: number;
  teamId: number;
  stats: AwardStatLineStats;
}

export type AwardStatLineStats = Omit<GameLogRecord, 'gameId' | 'playerId'>;

export interface SeasonTeamSnapshot {
  teamId: number;
  conference: string;
  rating: number;
  prestige: number;
  ranking: number;
  record: string;
  offense: TeamAggregateTotals;
  defense: TeamAggregateTotals;
}

export interface SeasonMemory {
  year: number;
  teamSnapshots: SeasonTeamSnapshot[];
  postseason: SeasonPostseasonArchive;
  awards: SeasonAwardWinner[];
}

export class SeasonMemoryDataIntegrityError extends Error {
  constructor(message = 'Saved dynasty memory does not match the current data model.') {
    super(message);
    this.name = 'SeasonMemoryDataIntegrityError';
  }
}
