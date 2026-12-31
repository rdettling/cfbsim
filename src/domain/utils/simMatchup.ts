import type { GameData, SimMatchup } from '../../types/game';
import { SECONDS_PER_QUARTER } from '../sim/clock';
import { resolveHomeAway } from './gameDisplay';

type LiveMatchupState = {
  isTeamAOnOffense: boolean;
  currentDriveNum: number | null;
  quarter: number;
  clockSecondsLeft: number;
  inOvertime: boolean;
  overtimeCount: number;
  timeoutsRemainingA: number;
  timeoutsRemainingB: number;
};

type MatchupGame = Pick<
  GameData,
  'teamA' | 'teamB' | 'homeTeamId' | 'awayTeamId' | 'neutralSite' | 'scoreA' | 'scoreB'
>;

export const buildSimMatchup = (game: MatchupGame, live?: LiveMatchupState): SimMatchup => {
  const { home, away, neutral } = resolveHomeAway(game);
  const awayIsTeamA = away.id === game.teamA.id;
  const timeoutsRemainingA = live?.timeoutsRemainingA ?? 0;
  const timeoutsRemainingB = live?.timeoutsRemainingB ?? 0;

  return {
    homeTeam: home,
    awayTeam: away,
    neutralSite: neutral,
    homeScore: awayIsTeamA ? game.scoreB : game.scoreA,
    awayScore: awayIsTeamA ? game.scoreA : game.scoreB,
    awayIsTeamA,
    isAwayOnOffense: live ? awayIsTeamA === live.isTeamAOnOffense : false,
    currentDriveNum: live?.currentDriveNum ?? null,
    quarter: live?.quarter ?? 1,
    clockSecondsLeft: live?.clockSecondsLeft ?? SECONDS_PER_QUARTER,
    inOvertime: live?.inOvertime ?? false,
    overtimeCount: live?.overtimeCount ?? 0,
    awayTimeoutsRemaining: awayIsTeamA ? timeoutsRemainingA : timeoutsRemainingB,
    homeTimeoutsRemaining: awayIsTeamA ? timeoutsRemainingB : timeoutsRemainingA,
  };
};
