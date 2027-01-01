import type { PlayRecord } from '../../../types/db';
import type { GameTeamStats } from '../../../types/stats';

export const buildGameTeamStats = (teamId: number, plays: PlayRecord[]): GameTeamStats => {
  const teamPlays = plays.filter(
    play => play.offenseId === teamId && play.call.kind !== 'try' && play.call.kind !== 'kickoff',
  );
  const passPlays = teamPlays.filter(play => play.playType === 'pass');
  const runPlays = teamPlays.filter(play => play.playType === 'run');
  const passYards = passPlays.reduce((sum, play) => sum + play.yardsGained, 0);
  const rushYards = runPlays.reduce((sum, play) => sum + play.yardsGained, 0);
  const firstDowns = teamPlays.filter(play => play.yardsGained >= play.yardsLeft).length;
  const turnovers = teamPlays.filter(
    play => play.result === 'interception' || play.result === 'fumble'
  ).length;
  const sacksAllowed = teamPlays.filter(play => play.result === 'sack').length;
  const explosivePlays = teamPlays.filter(
    play => (play.playType === 'run' || play.playType === 'pass') && play.yardsGained >= 20
  ).length;
  const playsCount = teamPlays.length;
  const passAttempts = passPlays.length;
  const runAttempts = runPlays.length;
  const timeOfPossessionSeconds = teamPlays.reduce(
    (sum, play) => sum + (
      play.timing.kind === 'regulation' ? Math.max(play.timing.elapsedSeconds, 0) : 0
    ),
    0
  );

  const drivesById = new Map<number, PlayRecord[]>();
  teamPlays.forEach(play => {
    const current = drivesById.get(play.driveId) ?? [];
    current.push(play);
    drivesById.set(play.driveId, current);
  });
  const redZoneTrips = Array.from(drivesById.values()).filter(drivePlays =>
    drivePlays.some(play => play.startingFP >= 80)
  );
  const redZoneTds = redZoneTrips.filter(drivePlays =>
    drivePlays.some(play => play.result === 'touchdown')
  ).length;

  const thirdDownAttempts = teamPlays.filter(play => play.down === 3).length;
  const thirdDownMade = teamPlays.filter(
    play => play.down === 3 && play.yardsGained >= play.yardsLeft
  ).length;
  const goForItFourthDownPlays = teamPlays.filter(
    play => play.down === 4 && play.playType !== 'punt' && play.playType !== 'field goal'
  );
  const fourthDownAttempts = goForItFourthDownPlays.length;
  const fourthDownMade = goForItFourthDownPlays.filter(
    play => play.yardsGained >= play.yardsLeft
  ).length;
  return {
    passYards,
    rushYards,
    firstDowns,
    turnovers,
    plays: playsCount,
    runAttempts,
    passAttempts,
    thirdDown: {
      made: thirdDownMade,
      attempts: thirdDownAttempts,
    },
    fourthDown: {
      made: fourthDownMade,
      attempts: fourthDownAttempts,
    },
    redZone: {
      tds: redZoneTds,
      trips: redZoneTrips.length,
    },
    sacksAllowed,
    explosivePlays,
    timeOfPossessionSeconds,
  };
};
