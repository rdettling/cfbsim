import type { GameRecord } from '../../types/db';
import type { LeagueState } from '../../types/league';

export const canStartLiveGame = (league: LeagueState, game: GameRecord) =>
  league.info.stage === 'season' &&
  league.scheduleBuilt &&
  league.simInitialized &&
  game.year === league.info.currentYear &&
  game.weekPlayed === league.info.currentWeek &&
  game.winnerId === null;
