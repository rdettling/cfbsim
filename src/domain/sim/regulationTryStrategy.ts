import { SECONDS_PER_QUARTER } from './clock';
import { SIM_TUNING, type SimTuning } from './config';

const SECONDS_PER_MINUTE = 60;
const REGULATION_MINUTES = 4 * SECONDS_PER_QUARTER / SECONDS_PER_MINUTE;
const MAX_MARGIN = 8 * REGULATION_MINUTES;

const expectedWinChance = (miss: number, make: number, probability: number) =>
  miss + probability * (make - miss);

const kickPreference = (openingPreference: number, minutesLeft: number) =>
  openingPreference * Math.sqrt(minutesLeft / REGULATION_MINUTES);

const winChanceAt = (row: Float64Array, margin: number) =>
  row[margin + MAX_MARGIN] ?? Number(margin > 0);

const buildRow = (value: (margin: number) => number) =>
  Float64Array.from({ length: 2 * MAX_MARGIN + 1 }, (_, index) => value(index - MAX_MARGIN));

const buildWinChances = ({ extraPointMakeProbability, regulationStrategy }: SimTuning['conversions']) => {
  const {
    averageDriveSeconds,
    touchdownPerDrive,
    fieldGoalMakePerDrive,
    twoPointMakeProbability,
    openingKickPreference,
  } = regulationStrategy;
  const driveEndsPerMinute = SECONDS_PER_MINUTE / averageDriveSeconds;
  const emptyDriveProbability = 1 - touchdownPerDrive - fieldGoalMakePerDrive;

  // Each state is from the perspective of the team with the ball. A tie at
  // the end of regulation gives evenly matched teams an equal chance in OT.
  const rows = [buildRow(margin => margin === 0 ? 0.5 : Number(margin > 0))];
  for (let minutesLeft = 1; minutesLeft <= REGULATION_MINUTES; minutesLeft++) {
    const previous = rows[minutesLeft - 1];
    const nextTryKickPreference = kickPreference(openingKickPreference, minutesLeft - 1);
    rows.push(buildRow(margin => {
      // The drive either continues or ends and gives possession to the other team.
      const afterDrive = (points: number) => 1 - winChanceAt(previous, -(margin + points));
      const miss = afterDrive(6);
      const kick = expectedWinChance(miss, afterDrive(7), extraPointMakeProbability);
      const two = expectedWinChance(miss, afterDrive(8), twoPointMakeProbability);
      const touchdown = two - kick > nextTryKickPreference ? two : kick;
      const driveEnds = emptyDriveProbability * afterDrive(0)
        + fieldGoalMakePerDrive * afterDrive(3)
        + touchdownPerDrive * touchdown;

      return (1 - driveEndsPerMinute) * winChanceAt(previous, margin) + driveEndsPerMinute * driveEnds;
    }));
  }
  return rows;
};

let projection: { tuningKey: string; winChances: Float64Array[] } | undefined;

export const shouldGoForTwoInRegulation = (margin: number, secondsLeft: number) => {
  const tuning = SIM_TUNING.conversions;
  const tuningKey = JSON.stringify(tuning);
  if (projection?.tuningKey !== tuningKey) {
    projection = { tuningKey, winChances: buildWinChances(tuning) };
  }
  const { winChances } = projection;
  const minutesLeft = secondsLeft / SECONDS_PER_MINUTE;
  const lowerMinute = Math.floor(minutesLeft);
  const upperMinute = Math.ceil(minutesLeft);
  const fraction = minutesLeft - lowerMinute;
  const afterTry = (points: number) => {
    // The opponent has the next possession. Interpolate for the actual clock.
    const opponentMargin = -(margin + points);
    const lower = winChanceAt(winChances[lowerMinute], opponentMargin);
    const upper = winChanceAt(winChances[upperMinute], opponentMargin);
    return 1 - (lower + fraction * (upper - lower));
  };
  const miss = afterTry(0);
  const kick = expectedWinChance(miss, afterTry(1), tuning.extraPointMakeProbability);
  const two = expectedWinChance(miss, afterTry(2), tuning.regulationStrategy.twoPointMakeProbability);
  return two - kick > kickPreference(tuning.regulationStrategy.openingKickPreference, minutesLeft);
};
