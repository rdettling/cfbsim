import type { Team } from './domain';
import type {
  BallReturn,
  ClockManagementAction,
  ClockTempo,
  DefensiveIntent,
  DriveRecord,
  OffensiveConcept,
  PlayCall,
  PlayRecord,
  PlayerRecord,
} from './db';
import type { GameType } from './news';

export interface SimGame {
  id: number;
  teamA: Team;
  teamB: Team;
  homeTeam: Team | null;
  awayTeam: Team | null;
  neutralSite: boolean;
  venue: string | null;
  winner: Team | null;
  baseLabel: string;
  name: string | null;
  gameType: GameType;
  rivalryKey: string | null;
  spreadA: string;
  spreadB: string;
  moneylineA: string;
  moneylineB: string;
  winProbA: number;
  winProbB: number;
  weekPlayed: number;
  year: number;
  rankATOG: number;
  rankBTOG: number;
  resultA: 'W' | 'L' | null;
  resultB: 'W' | 'L' | null;
  overtime: number;
  quarter: number;
  clockSecondsLeft: number;
  clockRunning: boolean;
  timeoutsRemainingA: number;
  timeoutsRemainingB: number;
  scoreA: number;
  scoreB: number;
  watchability: number | null;
}

export type ClockState = {
  quarter: number;
  secondsLeft: number;
  clockRunning: boolean;
};

export type PlayClock =
  | { period: 'regulation'; quarter: number; secondsLeft: number }
  | { period: 'overtime'; round: number };

export type WinProbabilitySnap = {
  phase: 'scrimmage' | 'try';
  clock: PlayClock;
  scoreA: number;
  scoreB: number;
  possession: 'A' | 'B';
  fieldPosition: number;
  down: number;
  yardsToGo: number;
};

export type PlaySituation = {
  down: number;
  yardsLeft: number;
  fieldPosition: number;
  offenseLead: number;
  clock: ClockState;
};

export type InterceptionOutcome = {
  outcome: 'interception';
  yards: 0;
  // Measured from the original offense's goal line.
  turnoverSpot: number;
  return: BallReturn | null;
  touchback: boolean;
};

export type ScrimmageOutcome =
  | { outcome: 'run' | 'pass' | 'sack' | 'incomplete pass' | 'touchdown' | 'fumble recovered by offense'; yards: number }
  | { outcome: 'fumble'; yards: number; turnoverSpot: number }
  | InterceptionOutcome;

export interface SimDrive {
  record: DriveRecord;
  plays: PlayRecord[];
  nextFieldPosition: number | null;
}

export interface StartersCache {
  byTeamPos: Map<string, PlayerRecord[]>;
  byId: Map<number, PlayerRecord>;
}

export type SimContext = {
  game: SimGame;
  starters: StartersCache;
  offense: Team;
  defense: Team;
  overtimePossession: 0 | 1 | null;
};

export type GameSimulation = {
  openingIsTeamA: boolean;
  possession: SimContext;
  driveState: InteractiveDriveState;
};

export type InteractivePlayInstruction =
  | { kind: 'offense'; concept: OffensiveConcept }
  | { kind: 'defense'; intent: DefensiveIntent }
  | { kind: 'clock_management'; action: ClockManagementAction }
  | { kind: 'special_teams'; concept: 'punt' | 'field_goal' }
  | Extract<PlayCall, { kind: 'kickoff' }>
  | { kind: 'try'; attempt: 'extra_point' }
  | { kind: 'try_offense'; concept: OffensiveConcept }
  | { kind: 'try_defense'; intent: DefensiveIntent };

export type InteractivePlayChoice = InteractivePlayInstruction | 'auto';

export type TimeoutInstruction = 'auto' | 'use' | 'hold';

export interface InteractiveStepInstruction {
  call: InteractivePlayChoice;
  tempo: ClockTempo | 'auto';
  timeoutAfter: {
    offense: TimeoutInstruction;
    defense: TimeoutInstruction;
  };
}

export interface InteractiveDriveState {
  drive: DriveRecord;
  phase: 'kickoff' | 'scrimmage' | 'try';
  tryOrigin: 'touchdown' | 'overtime_shootout' | null;
  tryTiming: Extract<import('./db').PlayTiming, { kind: 'try' }> | null;
  automaticOffenseIntent: 'standard' | 'field_goal_kick_next';
  fieldPosition: number;
  down: number;
  yardsLeft: number;
  playCount: number;
}

export type InteractiveStepResult = {
  state: InteractiveDriveState;
  play: PlayRecord;
} & (
  | { driveComplete: false; nextFieldPosition: null }
  // A completed drive with no next field position schedules a kickoff.
  | { driveComplete: true; nextFieldPosition: number | null }
);
