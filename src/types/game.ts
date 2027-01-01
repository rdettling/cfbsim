import type { PlayCall, PlayParticipants, PlayTiming } from './db';

export interface Play {
  id: number;
  driveId?: number;
  down: number;
  yardsLeft: number;
  startingFP: number;
  playType: string;
  yardsGained: number;
  text: string;
  header: string;
  result: string;
  scoreA: number;
  scoreB: number;
  call: PlayCall;
  participants: PlayParticipants;
  timing: PlayTiming;
}

export interface LiveScoringPlay {
  id: number;
  teamName: string;
  label: string;
  points: number;
  endZone: 'left' | 'right';
}

export interface Drive {
  driveNum: number;
  offenseId: number;
  offense: string;
  defense: string;
  startingFP: number;
  result: string;
  points: number;
  yards?: number;
  plays: Play[];
  scoreAAfter?: number;
  scoreBAfter?: number;
}

export interface GameData {
  id: number;
  base_label: string;
  story: import('./news').GameNewsItem | null;
  homeTeamId?: number | null;
  awayTeamId?: number | null;
  neutralSite: boolean;
  venue: string | null;
  teamA: {
    id: number;
    name: string;
    ranking: number;
    record: string;
    colorPrimary?: string;
    colorSecondary?: string;
    mascot?: string;
  };
  teamB: {
    id: number;
    name: string;
    ranking: number;
    record: string;
    colorPrimary?: string;
    colorSecondary?: string;
    mascot?: string;
  };
  scoreA: number;
  scoreB: number;
}

export interface SimMatchup {
  homeTeam: GameData['teamA'];
  awayTeam: GameData['teamA'];
  neutralSite: boolean;
  homeScore: number;
  awayScore: number;
  awayIsTeamA: boolean;
  isAwayOnOffense: boolean;
  currentDriveNum: number | null;
  quarter: number;
  clockSecondsLeft: number;
  inOvertime: boolean;
  overtimeCount: number;
  awayTimeoutsRemaining: number;
  homeTimeoutsRemaining: number;
}

export interface PreviousMatchup {
  rowKey: string;
  source: 'simulated' | 'historical';
  gameId: number | null;
  year: number;
  week: number;
  label: string;
  site: 'teamA-home' | 'teamB-home' | 'neutral';
  teamAScore: number;
  teamBScore: number;
  winnerSide: 'teamA' | 'teamB' | null;
}

export interface PreviousMatchups {
  rows: PreviousMatchup[];
  series: {
    teamAWins: number;
    teamBWins: number;
    ties: number;
  };
}
