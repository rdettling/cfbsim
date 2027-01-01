import type { PlayoffConfiguration } from './domain';
import type {
  Conference,
  Info,
  LeagueStage,
  OffseasonStage,
  Team,
  PreviewData,
  ScheduleGame,
  NextSeasonConfiguration,
  SeasonSettings,
  NewLeagueConferenceSetup,
  RivalryPlanWarning,
  PendingRivalry,
} from './domain';
import type { LeagueNavigationData } from './navigation';
import type { RosterProgressionReport } from './roster';

export interface HomeProgramSummary {
  name: string;
  record: string;
  ranking: number;
  conference: string;
  rating: number;
  colorPrimary: string;
}

export type HomeData =
  | {
      info: null;
      program: null;
    }
  | {
      info: Info;
      program: HomeProgramSummary;
      games: { last: ScheduleGame | null; current: ScheduleGame | null } | null;
    };

export interface NewLeagueData {
  years: string[];
  preview: PreviewData | null;
  selectedYear: string | null;
}

export interface StartNewLeagueInput {
  teamName: string;
  year: string;
  conferenceSetup: NewLeagueConferenceSetup;
  playoff: PlayoffConfiguration;
}

export interface NonConData extends LeagueNavigationData {
  schedule: ScheduleGame[];
  pending_rivalries: PendingRivalry[];
  rivalryWarnings: RivalryPlanWarning[];
}

export type ManualNonConLocation = 'Home' | 'Away';

export type NonConScheduleSiteChoice =
  | {
      kind: 'manual';
      location: ManualNonConLocation;
    }
  | {
      kind: 'rivalry';
    };

export interface ScheduleNonConGameInput {
  opponentName: string;
  week: number;
  site: NonConScheduleSiteChoice;
}

interface EligibleNonConOpponentSummary {
  name: string;
  conference: string;
  ranking: number;
  record: string;
  rating: number;
}

export type EligibleNonConOpponent = EligibleNonConOpponentSummary & (
  | {
      rivalry: null;
      site: {
        kind: 'selectable';
      };
    }
  | {
      rivalry: {
        name: string | null;
      };
      site: {
        kind: 'fixed';
        location: 'Home' | 'Away' | 'Neutral';
        venue: string | null;
      };
    }
);

export type PlayoffGameSlot =
  | 'left_r1_1' | 'left_r1_2' | 'right_r1_1' | 'right_r1_2'
  | 'left_quarter_1' | 'left_quarter_2' | 'right_quarter_1' | 'right_quarter_2'
  | 'left_semi' | 'right_semi' | 'natty'
  | `first_${number}` | `second_${number}`;

export type PlayoffState = {
  seeds: number[];
} & Partial<Record<PlayoffGameSlot, number>>;

export interface ResumeSnapshotResult {
  opponentId: number;
  opponent: string;
  opponentRanking: number;
}

export interface ResumeSnapshotTeam {
  teamId: number;
  name: string;
  ranking: number;
  conference: string;
  record: string;
  resumeScoreRank: number;
  performanceIndexRank: number;
  top25Record: string;
  bestWin: ResumeSnapshotResult | null;
  worstLoss: ResumeSnapshotResult | null;
  seed: number | null;
  isAutobid: boolean;
  hasBye: boolean;
  isChampion: boolean;
}

export interface ResumeComparisonSnapshot {
  year: number;
  frozenAfterWeek: number;
  playoff: PlayoffConfiguration;
  teams: ResumeSnapshotTeam[];
}

export interface LeagueState {
  info: Info;
  teams: Team[];
  conferences: Conference[];
  pending_rivalries: PendingRivalry[];
  declinedRivalries: string[];
  rivalryHostSeeds: Record<string, string>;
  scheduleBuilt: boolean;
  simInitialized: boolean;
  lineupOrder: Record<string, number[]>;
  seasonSettings: SeasonSettings;
  nextSeason: NextSeasonConfiguration;
  playoff: PlayoffState;
  resumeSnapshot: ResumeComparisonSnapshot | null;
  rosterProgression: RosterProgressionReport | null;
  idCounters: {
    game: number;
    player: number;
  };
}

export interface OffseasonAdvanceResult {
  previousStage: OffseasonAdvanceStage;
  currentStage: Exclude<OffseasonStage, 'summary'>;
  route: string;
}

export type OffseasonAdvanceStage = Exclude<
  OffseasonStage,
  'recruiting' | 'roster_cuts'
>;

export type LeagueDataIntegrityCode =
  | 'INVALID_LEAGUE_STATE'
  | 'INVALID_ROSTER_STATE';

export class LeagueDataIntegrityError extends Error {
  constructor(
    readonly code: LeagueDataIntegrityCode,
    message: string,
  ) {
    super(message);
    this.name = 'LeagueDataIntegrityError';
  }
}

export class OffseasonStageMismatchError extends Error {
  readonly expectedStage: OffseasonAdvanceStage;
  readonly actualStage: LeagueStage;

  constructor(expectedStage: OffseasonAdvanceStage, actualStage: LeagueStage) {
    super(
      `Cannot advance offseason from ${expectedStage}; the persisted league is at ${actualStage}.`,
    );
    this.name = 'OffseasonStageMismatchError';
    this.expectedStage = expectedStage;
    this.actualStage = actualStage;
  }
}

export class NextSeasonConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NextSeasonConfigurationError';
  }
}

export class NewLeagueConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NewLeagueConfigurationError';
  }
}

export class HistoricalDataError extends Error {
  readonly targetYear: number;

  constructor(targetYear: number, message: string) {
    super(message);
    this.name = 'HistoricalDataError';
    this.targetYear = targetYear;
  }
}

export class OffseasonConfigurationConflictError extends Error {
  constructor() {
    super(
      'Next season settings changed while advancement was preparing. Review the refreshed setup and try again.',
    );
    this.name = 'OffseasonConfigurationConflictError';
  }
}

export const DEFAULT_SEASON_SETTINGS: SeasonSettings = {
  conferencePolicy: 'historical',
  playoff: {
    teams: 12,
    selection: { type: 'conference-champions', autobids: 6 },
    seeding: { type: 'champions-first', count: 4 },
  },
};

export const DEFAULT_NEXT_SEASON_CONFIGURATION: NextSeasonConfiguration = {
  ...DEFAULT_SEASON_SETTINGS,
  postseasonPolicy: 'historical',
};
