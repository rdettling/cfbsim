import type { Play, Drive } from '../../types/game';
import type { PlayRecord, DriveRecord } from '../../types/db';
import type { Team } from '../../types/domain';
import { formatFieldLocation } from './plays';

export const mapPlayRecord = (play: PlayRecord): Play => ({
  id: play.id,
  driveId: play.driveId,
  down: play.down,
  yardsLeft: play.yardsLeft,
  startingFP: play.startingFP,
  playType: play.playType,
  yardsGained: play.yardsGained,
  text: play.text,
  header: play.header,
  result: play.result,
  scoreA: play.scoreA,
  scoreB: play.scoreB,
  call: play.call,
  participants: play.participants,
  timing: play.timing,
});

export const buildDriveUi = (
  driveRecord: DriveRecord,
  teamsById: Map<number, Team>,
  plays: Play[],
): Drive => {
  const offense = teamsById.get(driveRecord.offenseId);
  const defense = teamsById.get(driveRecord.defenseId);
  return {
    driveNum: driveRecord.driveNum,
    offenseId: driveRecord.offenseId,
    offense: offense?.name ?? '',
    defense: defense?.name ?? '',
    startingFP: driveRecord.startingFP,
    result: driveRecord.result,
    points: driveRecord.points,
    scoreAAfter: driveRecord.scoreAAfter,
    scoreBAfter: driveRecord.scoreBAfter,
    plays,
    yards: plays.reduce(
      (sum, play) => sum + (play.call.kind === 'try' ? 0 : play.yardsGained),
      0,
    ),
  };
};

export const buildNextHeader = (
  fieldPosition: number,
  down: number,
  yardsLeft: number,
  offense: Pick<Team, 'abbreviation'>,
  defense: Pick<Team, 'abbreviation'>,
) => {
  const downSuffix = down === 1 ? 'st' : down === 2 ? 'nd' : down === 3 ? 'rd' : 'th';
  return `${down}${downSuffix} & ${yardsLeft} at ${formatFieldLocation(fieldPosition, offense, defense)}`;
};
