import type { Team } from '../../types/domain';
import type { SimGame, SimDrive, StartersCache } from '../../types/sim';
import type { Drive, GameData } from '../../types/game';
import type { GameRecord, DriveRecord, PlayRecord } from '../../types/db';
import { advanceSimulationDrive, startGameSimulation } from './gameSimulation';
import { buildDriveUi, mapPlayRecord } from './ui';

export const simGame = (game: SimGame, starters: StartersCache) => {
  const simulation = startGameSimulation(game, starters);
  const drives: SimDrive[] = [];
  while (!game.winner) {
    drives.push(advanceSimulationDrive(simulation));
  }
  return drives;
};

export const buildDriveResponse = (
  drives: DriveRecord[],
  plays: PlayRecord[],
  teamsById: Map<number, Team>
): Drive[] => {
  const playsByDrive = new Map<number, PlayRecord[]>();
  plays.forEach(play => {
    const list = playsByDrive.get(play.driveId) ?? [];
    list.push(play);
    playsByDrive.set(play.driveId, list);
  });

  return drives
    .sort((a, b) => a.driveNum - b.driveNum)
    .map(drive => buildDriveUi(
      drive,
      teamsById,
      (playsByDrive.get(drive.id) ?? [])
        .sort((a, b) => a.id - b.id)
        .map(mapPlayRecord),
    ));
};

export const buildGameData = (
  game: GameRecord,
  teamsById: Map<number, Team>,
  story: import('../../types/news').GameNewsItem | null = null,
): GameData => {
  const teamA = teamsById.get(game.teamAId)!;
  const teamB = teamsById.get(game.teamBId)!;
  return {
    id: game.id,
    base_label: game.baseLabel,
    story,
    homeTeamId: game.homeTeamId,
    awayTeamId: game.awayTeamId,
    neutralSite: game.neutralSite,
    venue: game.venue,
    teamA: {
      id: teamA.id,
      name: teamA.name,
      ranking: game.rankATOG,
      record: teamA.record,
      colorPrimary: teamA.colorPrimary,
      colorSecondary: teamA.colorSecondary,
      mascot: teamA.mascot,
    },
    teamB: {
      id: teamB.id,
      name: teamB.name,
      ranking: game.rankBTOG,
      record: teamB.record,
      colorPrimary: teamB.colorPrimary,
      colorSecondary: teamB.colorSecondary,
      mascot: teamB.mascot,
    },
    scoreA: game.scoreA ?? 0,
    scoreB: game.scoreB ?? 0,
  };
};

export const hydrateGame = (game: GameRecord, teamsById: Map<number, Team>): SimGame => ({
  id: game.id,
  teamA: teamsById.get(game.teamAId)!,
  teamB: teamsById.get(game.teamBId)!,
  homeTeam: game.homeTeamId ? teamsById.get(game.homeTeamId)! : null,
  awayTeam: game.awayTeamId ? teamsById.get(game.awayTeamId)! : null,
  neutralSite: game.neutralSite,
  venue: game.venue,
  winner: game.winnerId ? teamsById.get(game.winnerId)! : null,
  baseLabel: game.baseLabel,
  name: game.name,
  gameType: game.gameType,
  rivalryKey: game.rivalryKey,
  spreadA: game.spreadA,
  spreadB: game.spreadB,
  moneylineA: game.moneylineA,
  moneylineB: game.moneylineB,
  winProbA: game.winProbA,
  winProbB: game.winProbB,
  weekPlayed: game.weekPlayed,
  year: game.year,
  rankATOG: game.rankATOG,
  rankBTOG: game.rankBTOG,
  resultA: game.resultA,
  resultB: game.resultB,
  overtime: game.overtime,
  quarter: game.quarter,
  clockSecondsLeft: game.clockSecondsLeft,
  clockRunning: false,
  timeoutsRemainingA: 3,
  timeoutsRemainingB: 3,
  scoreA: game.scoreA ?? 0,
  scoreB: game.scoreB ?? 0,
  watchability: game.watchability,
});
