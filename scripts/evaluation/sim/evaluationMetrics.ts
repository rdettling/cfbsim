import { isRushingFumble } from '../../../src/domain/sim/fumbles';
import type {
  ClockTempo,
  DefensiveIntent,
  DriveRecord,
  OffensiveConcept,
  PlayRecord,
} from '../../../src/types/db';
import { OFFENSIVE_CONCEPTS } from '../../../src/domain/sim/concepts';
import { DEFENSIVE_INTENTS } from '../../../src/domain/sim/defensiveIntents';
import { twoPointSucceeded } from '../../../src/domain/sim/conversions';
import { pointsForPlayResult } from '../../../src/domain/sim/driveScoring';
import { isDefensiveReturnTouchdown, isKickoffOnlyDrive, returnScored } from '../../../src/domain/sim/returns';
import {
  percentile,
  populationStandardDeviation,
  SIM_CALIBRATION_BENCHMARK,
} from './calibrationBenchmark';
import {
  measureCalibration,
  type CalibrationSummary,
  type DistributionSummary,
  type RatingResult,
} from './calibrationMetrics';
import type { SimulationEvaluationOptions } from './cli';
const DRIVE_ENDING_CATEGORIES = [
  'touchdown',
  'punt',
  'field_goal',
  'turnover',
  'turnover_on_downs',
  'period_end',
  'other',
] as const;
type DriveEndingCategory = typeof DRIVE_ENDING_CATEGORIES[number];

type MetricGame = {
  scoreA: number;
  scoreB: number;
  overtime: number;
};

type MetricPlay = Pick<
  PlayRecord,
  'call'
  | 'down'
  | 'yardsLeft'
  | 'yardsGained'
  | 'return'
  | 'playType'
  | 'result'
  | 'startingFP'
  | 'timing'
>;

const isScrimmageSnap = (play: MetricPlay) => play.call.kind !== 'try'
  && (play.playType === 'run' || play.playType === 'pass');

export type MetricDrive = {
  record: Pick<DriveRecord, 'result' | 'points' | 'startingFP'>;
  plays: readonly MetricPlay[];
};

type GoalToGoCounts = {
  yardsToGoal: number;
  run: { attempts: number; touchdowns: number };
  pass: { attempts: number; touchdowns: number };
};

type ShortYardageCounts = {
  down: 3 | 4;
  yardsLeft: number;
  run: { attempts: number; conversions: number };
  pass: { attempts: number; conversions: number };
};

type OpenFieldRushingCounts = {
  attempts: number;
  zeroOrNegative: number;
  gainsAtLeast10: number;
  gainsAtLeast20: number;
  gainsAtLeast40: number;
  gainsAtLeast60: number;
  touchdowns: number;
};

type FourthDownKickCounts = {
  yardsLeft: number;
  snaps: number;
  attempts: number;
};

type RedZoneKickingCounts = {
  trips: number;
  attempts: number;
  makes: number;
  earlyFourthDown: FourthDownKickCounts[];
};

type EqualTeamMetrics = {
  combinedPointsPerGame: number;
  resolvedPlaysPerGame: number;
  scrimmagePlaysPerGame: number;
  offensiveYardsPerGame: number;
  yardsPerPlay: number;
  drivesPerGame: number;
  threeAndOutsPerGame: number;
  threeAndOutRate: number;
  driveEndings: Record<DriveEndingCategory, { perGame: number; share: number }>;
  passPlayShare: number;
  completionRate: number;
  sackRate: number;
  interceptionRate: number;
  fumbleRate: number;
  rushingYardsPerAttempt: number;
  passingYardsPerAttempt: number;
  passingYardsPerCompletion: number;
  puntsPerGame: number;
  fieldGoalAttemptsPerGame: number;
  madeFieldGoalsPerGame: number;
  fieldGoalMakeRate: number;
  touchdownsPerGame: number;
  returnTouchdownsPerGame: { kickoff: number; punt: number; interception: number };
  onsideKicks: { attempts: number; recoveries: number; perGame: number; recoveryRate: number };
  turnoversPerGame: number;
  fumblesLostPerGame: number;
  thirdDownAttemptsPerGame: number;
  thirdDownConversionRate: number;
  fourthDownAttemptsPerGame: number;
  fourthDownConversionRate: number;
  redZoneTripsPerGame: number;
  redZoneScoringRate: number;
  redZoneTouchdownRate: number;
  redZoneKicking: RedZoneKickingCounts;
  goalToGo: GoalToGoCounts[];
  openFieldShortYardage: ShortYardageCounts[];
  openFieldRushing: OpenFieldRushingCounts;
  overtimeGameRate: number;
  fieldPosition: {
    minimum: number;
    maximum: number;
    invalidCount: number;
  };
};

type EqualTeamDistributions = {
  combinedPoints: DistributionSummary;
  margin: DistributionSummary;
  offensiveYards: DistributionSummary;
  scrimmagePlays: DistributionSummary;
  touchdowns: DistributionSummary;
  turnovers: DistributionSummary;
  punts: DistributionSummary;
  resultShares: {
    marginAtMostThree: number;
    marginAtMostEight: number;
    marginAtLeastTwenty: number;
    marginAtLeastThirty: number;
    shutout: number;
    combinedAtLeastSeventy: number;
    combinedAtMostThirty: number;
  };
};

type ConceptMetric = {
  calls: number;
  yardsPerPlay: number;
  successRate: number;
  explosiveRate: number;
  negativePlayRate: number;
  turnoverRate: number;
  fumbleRate: number;
  completionRate: number;
  sackRate: number;
  interceptionRate: number;
  yardsPerCompletion: number;
  completedPassExplosiveRate: number;
};

type ConceptMetrics = Record<OffensiveConcept, ConceptMetric>;
type DefensiveMetrics = Record<DefensiveIntent, ConceptMetric>;
type DefensiveMatchupMetrics = Record<
  DefensiveIntent,
  Record<OffensiveConcept, ConceptMetric>
>;

type TimingCategory =
  | 'run'
  | 'completedPass'
  | 'incompletePass'
  | 'sack'
  | 'specialTeams'
  | 'turnover';

type TimingCategoryMetric = {
  plays: number;
  averageLiveBallSeconds: number;
  averageElapsedSeconds: number;
};

type ClockMetrics = {
  byCategory: Record<TimingCategory, TimingCategoryMetric>;
  runningAfterShare: number;
  stoppedAfterShare: number;
  firstDownStopsPerGame: number;
  outOfBoundsStopsPerGame: number;
  twoMinuteTimeoutsPerGame: number;
  periodEventsPerGame: {
    endOfQuarter: number;
    halftime: number;
    endOfRegulation: number;
  };
  regulationTimeOfPossessionSecondsPerGame: number;
  management: {
    tempo: Record<ClockTempo, {
      plays: number;
      averageElapsedSeconds: number;
      averageRunoffSeconds: number;
    }>;
    chargedTimeoutsPerGame: number;
    offenseTimeoutsPerGame: number;
    defenseTimeoutsPerGame: number;
    firstHalfTimeoutsPerGame: number;
    secondHalfTimeoutsPerGame: number;
    spikesPerGame: number;
    kneelsPerGame: number;
    timeSavedPerGame: number;
  };
};

type TryMetrics = {
  touchdownDrives: {
    sixPoints: number;
    sevenPoints: number;
    eightPoints: number;
  };
  extraPoints: {
    attempts: number;
    made: number;
    makeRate: number;
  };
  twoPoints: {
    attempts: number;
    made: number;
    conversionRate: number;
  };
  skippedTries: number;
  automaticDecisionReasons: {
    ordinaryExtraPoint: number;
    regulationTwoPoint: number;
    firstOvertimeTieTwoPoint: number;
    mandatorySecondOvertimeTwoPoint: number;
    shootoutTwoPoint: number;
  };
  overtimeGamesEndingByPeriod: Record<string, number>;
};

export interface SimulationEvaluationSummary {
  configuration: SimulationEvaluationOptions & {
    ratingDifferences: readonly number[];
    baseRating: number;
  };
  checksum: string;
  baselineChecksum: string;
  baselineApplied: boolean;
  ratingResults: RatingResult[];
  equalTeamMetrics: EqualTeamMetrics;
  equalTeamDistributions: EqualTeamDistributions;
  conceptMetrics: ConceptMetrics;
  defensiveMetrics: DefensiveMetrics;
  defensiveMatchupMetrics: DefensiveMatchupMetrics;
  clockMetrics: ClockMetrics;
  tryMetrics: TryMetrics;
  calibration: CalibrationSummary;
  calibrationGaps: string[];
  violations: string[];
}

const average = (value: number, count: number) => count ? value / count : 0;

type EqualTeamTotals = {
  games: number;
  points: number;
  plays: number;
  scrimmagePlays: number;
  offensiveYards: number;
  rushingYards: number;
  passingYards: number;
  drives: number;
  threeAndOuts: number;
  driveEndings: Record<DriveEndingCategory, number>;
  runs: number;
  passes: number;
  passAttempts: number;
  completions: number;
  sacks: number;
  interceptions: number;
  fumbles: number;
  fumblesLost: number;
  punts: number;
  fieldGoals: number;
  madeFieldGoals: number;
  touchdowns: number;
  returnTouchdowns: { kickoff: number; punt: number; interception: number };
  onsideKicks: { attempts: number; recoveries: number };
  thirdDownAttempts: number;
  thirdDownConversions: number;
  fourthDownAttempts: number;
  fourthDownConversions: number;
  redZoneTrips: number;
  redZoneScores: number;
  redZoneTouchdowns: number;
  redZoneKicking: RedZoneKickingCounts;
  goalToGo: GoalToGoCounts[];
  openFieldShortYardage: ShortYardageCounts[];
  openFieldRushing: OpenFieldRushingCounts;
  overtimeGames: number;
  minimumFieldPosition: number;
  maximumFieldPosition: number;
  invalidFieldPositions: number;
  regulationPlays: number;
  runningAfter: number;
  stoppedAfter: number;
  firstDownStops: number;
  outOfBoundsStops: number;
  twoMinuteTimeouts: number;
  endOfQuarterEvents: number;
  halftimeEvents: number;
  endOfRegulationEvents: number;
  regulationElapsedSeconds: number;
  timingCategories: Record<TimingCategory, {
    plays: number;
    liveBallSeconds: number;
    elapsedSeconds: number;
  }>;
  tempo: Record<ClockTempo, {
    plays: number;
    elapsedSeconds: number;
    runoffPlays: number;
    runoffSeconds: number;
  }>;
  chargedTimeouts: number;
  offenseTimeouts: number;
  defenseTimeouts: number;
  firstHalfTimeouts: number;
  secondHalfTimeouts: number;
  spikes: number;
  kneels: number;
  timeoutSecondsSaved: number;
  touchdownDriveSixes: number;
  touchdownDriveSevens: number;
  touchdownDriveEights: number;
  extraPointAttempts: number;
  extraPointsMade: number;
  twoPointAttempts: number;
  twoPointsMade: number;
  skippedTries: number;
  ordinaryExtraPointDecisions: number;
  regulationTwoPointDecisions: number;
  firstOvertimeTieTwoPointDecisions: number;
  mandatorySecondOvertimeTwoPointDecisions: number;
  shootoutTwoPointDecisions: number;
  overtimeGamesEndingByPeriod: Map<number, number>;
  samples: {
    combinedPoints: number[];
    margins: number[];
    offensiveYards: number[];
    scrimmagePlays: number[];
    touchdowns: number[];
    turnovers: number[];
    punts: number[];
    shutouts: number;
  };
};

type ConceptTotal = {
  calls: number;
  yards: number;
  successes: number;
  explosives: number;
  negativePlays: number;
  turnovers: number;
  fumbles: number;
  completions: number;
  sacks: number;
  interceptions: number;
  completionYards: number;
  completedPassExplosives: number;
  runs: number;
  passes: number;
};

const createTimingCategoryTotals = (): EqualTeamTotals['timingCategories'] => ({
  run: { plays: 0, liveBallSeconds: 0, elapsedSeconds: 0 },
  completedPass: { plays: 0, liveBallSeconds: 0, elapsedSeconds: 0 },
  incompletePass: { plays: 0, liveBallSeconds: 0, elapsedSeconds: 0 },
  sack: { plays: 0, liveBallSeconds: 0, elapsedSeconds: 0 },
  specialTeams: { plays: 0, liveBallSeconds: 0, elapsedSeconds: 0 },
  turnover: { plays: 0, liveBallSeconds: 0, elapsedSeconds: 0 },
});

export const createEqualTeamTotals = (): EqualTeamTotals => ({
  games: 0,
  points: 0,
  plays: 0,
  scrimmagePlays: 0,
  offensiveYards: 0,
  rushingYards: 0,
  passingYards: 0,
  drives: 0,
  threeAndOuts: 0,
  driveEndings: Object.fromEntries(
    DRIVE_ENDING_CATEGORIES.map(category => [category, 0]),
  ) as Record<DriveEndingCategory, number>,
  runs: 0,
  passes: 0,
  passAttempts: 0,
  completions: 0,
  sacks: 0,
  interceptions: 0,
  fumbles: 0,
  fumblesLost: 0,
  punts: 0,
  fieldGoals: 0,
  madeFieldGoals: 0,
  touchdowns: 0,
  returnTouchdowns: { kickoff: 0, punt: 0, interception: 0 },
  onsideKicks: { attempts: 0, recoveries: 0 },
  thirdDownAttempts: 0,
  thirdDownConversions: 0,
  fourthDownAttempts: 0,
  fourthDownConversions: 0,
  redZoneTrips: 0,
  redZoneScores: 0,
  redZoneTouchdowns: 0,
  redZoneKicking: {
    trips: 0,
    attempts: 0,
    makes: 0,
    earlyFourthDown: Array.from({ length: 4 }, (_, index) => ({
      yardsLeft: index + 1,
      snaps: 0,
      attempts: 0,
    })),
  },
  goalToGo: Array.from({ length: 10 }, (_, index) => ({
    yardsToGoal: index + 1,
    run: { attempts: 0, touchdowns: 0 },
    pass: { attempts: 0, touchdowns: 0 },
  })),
  openFieldShortYardage: ([3, 4] as const).flatMap(down => Array.from({ length: 3 }, (_, index) => ({
    down,
    yardsLeft: index + 1,
    run: { attempts: 0, conversions: 0 },
    pass: { attempts: 0, conversions: 0 },
  }))),
  openFieldRushing: {
    attempts: 0,
    zeroOrNegative: 0,
    gainsAtLeast10: 0,
    gainsAtLeast20: 0,
    gainsAtLeast40: 0,
    gainsAtLeast60: 0,
    touchdowns: 0,
  },
  overtimeGames: 0,
  minimumFieldPosition: Number.POSITIVE_INFINITY,
  maximumFieldPosition: Number.NEGATIVE_INFINITY,
  invalidFieldPositions: 0,
  regulationPlays: 0,
  runningAfter: 0,
  stoppedAfter: 0,
  firstDownStops: 0,
  outOfBoundsStops: 0,
  twoMinuteTimeouts: 0,
  endOfQuarterEvents: 0,
  halftimeEvents: 0,
  endOfRegulationEvents: 0,
  regulationElapsedSeconds: 0,
  timingCategories: createTimingCategoryTotals(),
  tempo: {
    normal: { plays: 0, elapsedSeconds: 0, runoffPlays: 0, runoffSeconds: 0 },
    hurry_up: { plays: 0, elapsedSeconds: 0, runoffPlays: 0, runoffSeconds: 0 },
    chew_clock: { plays: 0, elapsedSeconds: 0, runoffPlays: 0, runoffSeconds: 0 },
  },
  chargedTimeouts: 0,
  offenseTimeouts: 0,
  defenseTimeouts: 0,
  firstHalfTimeouts: 0,
  secondHalfTimeouts: 0,
  spikes: 0,
  kneels: 0,
  timeoutSecondsSaved: 0,
  touchdownDriveSixes: 0,
  touchdownDriveSevens: 0,
  touchdownDriveEights: 0,
  extraPointAttempts: 0,
  extraPointsMade: 0,
  twoPointAttempts: 0,
  twoPointsMade: 0,
  skippedTries: 0,
  ordinaryExtraPointDecisions: 0,
  regulationTwoPointDecisions: 0,
  firstOvertimeTieTwoPointDecisions: 0,
  mandatorySecondOvertimeTwoPointDecisions: 0,
  shootoutTwoPointDecisions: 0,
  overtimeGamesEndingByPeriod: new Map(),
  samples: {
    combinedPoints: [],
    margins: [],
    offensiveYards: [],
    scrimmagePlays: [],
    touchdowns: [],
    turnovers: [],
    punts: [],
    shutouts: 0,
  },
});

const emptyConceptTotal = (): ConceptTotal => ({
  calls: 0,
  yards: 0,
  successes: 0,
  explosives: 0,
  negativePlays: 0,
  turnovers: 0,
  fumbles: 0,
  completions: 0,
  sacks: 0,
  interceptions: 0,
  completionYards: 0,
  completedPassExplosives: 0,
  runs: 0,
  passes: 0,
});

export const createConceptTotals = () => new Map<OffensiveConcept, ConceptTotal>(
  OFFENSIVE_CONCEPTS.map(concept => [concept, emptyConceptTotal()]),
);

export const createDefensiveTotals = () => new Map<DefensiveIntent, ConceptTotal>(
  DEFENSIVE_INTENTS.map(intent => [intent, emptyConceptTotal()]),
);

export const createDefensiveMatchupTotals = () => new Map<
  DefensiveIntent,
  Map<OffensiveConcept, ConceptTotal>
>(DEFENSIVE_INTENTS.map(intent => [
  intent,
  new Map(OFFENSIVE_CONCEPTS.map(concept => [concept, emptyConceptTotal()])),
]));

const recordPlayMetric = (total: ConceptTotal, play: MetricPlay) => {
  total.calls += 1;
  total.yards += play.yardsGained;
  if (play.playType === 'run') total.runs += 1;
  if (play.playType === 'pass') total.passes += 1;
  const successThreshold = play.down === 1
    ? play.yardsLeft * 0.5
    : play.down === 2
      ? play.yardsLeft * 0.7
      : play.yardsLeft;
  const turnover = play.result === 'interception' || play.result === 'fumble';
  if (!turnover && (play.result === 'touchdown' || play.yardsGained >= successThreshold)) {
    total.successes += 1;
  }
  if (play.yardsGained >= 20) total.explosives += 1;
  if (play.yardsGained <= 0) total.negativePlays += 1;
  if (turnover) total.turnovers += 1;
  if (isRushingFumble(play.result)) total.fumbles += 1;
  if (play.playType === 'pass'
    && (play.result === 'pass' || play.result === 'touchdown')) {
    total.completions += 1;
    total.completionYards += play.yardsGained;
    if (play.yardsGained >= 20) total.completedPassExplosives += 1;
  }
  if (play.result === 'sack') total.sacks += 1;
  if (play.result === 'interception') total.interceptions += 1;
};

export const recordGameMetrics = (
  totals: EqualTeamTotals,
  conceptTotals: Map<OffensiveConcept, ConceptTotal>,
  defensiveTotals: Map<DefensiveIntent, ConceptTotal>,
  matchupTotals: Map<DefensiveIntent, Map<OffensiveConcept, ConceptTotal>>,
  game: MetricGame,
  drives: readonly MetricDrive[],
) => {
  const plays = drives.flatMap(drive => drive.plays);
  const ordinaryPlays = plays.filter(play => play.call.kind !== 'try' && play.call.kind !== 'kickoff');
  const scrimmagePlays = plays.filter(isScrimmageSnap);
  const gameOffensiveYards = scrimmagePlays.reduce(
    (total, play) => total + play.yardsGained,
    0,
  );
  const gameTouchdowns = scrimmagePlays.filter(play => play.result === 'touchdown').length;
  const gameTurnovers = ordinaryPlays.filter(play => (
    play.result === 'interception' || play.result === 'fumble'
  )).length;
  const gamePunts = ordinaryPlays.filter(play => play.result === 'punt').length;
  totals.games += 1;
  totals.points += game.scoreA + game.scoreB;
  totals.plays += ordinaryPlays.length;
  totals.scrimmagePlays += scrimmagePlays.length;
  totals.offensiveYards += gameOffensiveYards;
  totals.samples.combinedPoints.push(game.scoreA + game.scoreB);
  totals.samples.margins.push(Math.abs(game.scoreA - game.scoreB));
  totals.samples.offensiveYards.push(gameOffensiveYards);
  totals.samples.scrimmagePlays.push(scrimmagePlays.length);
  totals.samples.touchdowns.push(gameTouchdowns);
  totals.samples.turnovers.push(gameTurnovers);
  totals.samples.punts.push(gamePunts);
  if (game.scoreA === 0 || game.scoreB === 0) totals.samples.shutouts += 1;
  const ordinaryDrives = drives.filter(drive => {
    if (isKickoffOnlyDrive(drive.plays)) return false;
    const timing = drive.plays[0]?.timing;
    return !(timing?.kind === 'try'
      && timing.context === 'overtime'
      && timing.period >= 3);
  });
  totals.drives += ordinaryDrives.length;
  for (const drive of ordinaryDrives) {
    const result = drive.record.result;
    const category: DriveEndingCategory = result === 'touchdown'
      ? 'touchdown'
      : result === 'punt'
        ? 'punt'
        : result === 'made field goal' || result === 'missed field goal'
          ? 'field_goal'
          : result === 'interception' || result === 'fumble'
            ? 'turnover'
            : result === 'turnover on downs'
              ? 'turnover_on_downs'
              : result === 'end of half' || result === 'end of game'
                ? 'period_end'
                : 'other';
    totals.driveEndings[category] += 1;
    if (result === 'punt' && drive.plays.filter(isScrimmageSnap).length === 3) {
      totals.threeAndOuts += 1;
    }
  }
  if (game.overtime > 0) {
    totals.overtimeGames += 1;
    totals.overtimeGamesEndingByPeriod.set(
      game.overtime,
      (totals.overtimeGamesEndingByPeriod.get(game.overtime) ?? 0) + 1,
    );
  }
  for (const drive of drives) {
    const scoredTouchdown = drive.plays.some(play => play.result === 'touchdown');
    const defensiveTouchdown = drive.record.result === 'defensive return touchdown';
    const tryPlay = drive.plays.find(play => play.call.kind === 'try');
    if (scoredTouchdown || defensiveTouchdown) {
      const points = defensiveTouchdown ? 6 + pointsForPlayResult(tryPlay?.result ?? '') : drive.record.points;
      if (points === 6) totals.touchdownDriveSixes += 1;
      if (points === 7) totals.touchdownDriveSevens += 1;
      if (points === 8) totals.touchdownDriveEights += 1;
      if (!tryPlay) totals.skippedTries += 1;
    }
    const redZoneTrip = drive.plays.some(play => (
      isScrimmageSnap(play) && play.startingFP >= 80
    ));
    if (redZoneTrip) {
      totals.redZoneTrips += 1;
      if (drive.plays[0]?.timing.kind === 'regulation') {
        const kicking = totals.redZoneKicking;
        kicking.trips += 1;
        const made = drive.record.result === 'made field goal';
        kicking.attempts += Number(made || drive.record.result === 'missed field goal');
        kicking.makes += Number(made);
      }
      if (scoredTouchdown) {
        totals.redZoneTouchdowns += 1;
        totals.redZoneScores += 1;
      } else if (drive.plays.some(play => play.result === 'made field goal')) {
        totals.redZoneScores += 1;
      }
    }
    if (!tryPlay || tryPlay.call.kind !== 'try') continue;
    if (tryPlay.call.attempt === 'extra_point') {
      totals.extraPointAttempts += 1;
      totals.ordinaryExtraPointDecisions += 1;
      if (tryPlay.result === 'made extra point') totals.extraPointsMade += 1;
      continue;
    }
    totals.twoPointAttempts += 1;
    if (twoPointSucceeded(tryPlay.result)) totals.twoPointsMade += 1;
    if (tryPlay.timing.kind !== 'try') continue;
    if (tryPlay.timing.context === 'regulation') {
      totals.regulationTwoPointDecisions += 1;
    } else if (tryPlay.timing.period === 1) {
      totals.firstOvertimeTieTwoPointDecisions += 1;
    } else if (tryPlay.timing.period === 2) {
      totals.mandatorySecondOvertimeTwoPointDecisions += 1;
    } else {
      totals.shootoutTwoPointDecisions += 1;
    }
  }
  for (const play of plays) {
    if (play.call.kind === 'try') continue;
    if (play.playType === 'run') {
      totals.runs += 1;
      totals.rushingYards += play.yardsGained;
    }
    if (play.playType === 'pass') {
      totals.passes += 1;
      if (play.result !== 'sack') totals.passAttempts += 1;
      else totals.rushingYards += play.yardsGained;
    }
    if (play.playType === 'pass' && (play.result === 'pass' || play.result === 'touchdown')) {
      totals.completions += 1;
      totals.passingYards += play.yardsGained;
    }
    if (play.result === 'sack') totals.sacks += 1;
    if (play.result === 'interception') totals.interceptions += 1;
    if (isRushingFumble(play.result)) totals.fumbles += 1;
    if (play.result === 'fumble') totals.fumblesLost += 1;
    if (play.result === 'punt') totals.punts += 1;
    if (play.playType === 'field goal') {
      totals.fieldGoals += 1;
      if (play.result === 'made field goal') totals.madeFieldGoals += 1;
    }
    if (play.result === 'touchdown' && play.call.kind === 'scrimmage') totals.touchdowns += 1;
    if (play.call.kind === 'kickoff' && returnScored(play.return)) totals.returnTouchdowns.kickoff += 1;
    if (play.call.kind === 'kickoff' && play.call.attempt === 'onside') {
      totals.onsideKicks.attempts += 1;
      totals.onsideKicks.recoveries += Number(play.result === 'onside kick recovered by kicking team');
    }
    if (play.timing.kind === 'regulation' && isDefensiveReturnTouchdown(play)) {
      if (play.result === 'interception') totals.returnTouchdowns.interception += 1;
      if (play.result === 'punt') totals.returnTouchdowns.punt += 1;
    }
    if (play.down === 4 && play.startingFP >= 80 && play.timing.kind === 'regulation'
      && play.timing.start.quarter < 4
      && (play.call.kind === 'scrimmage' || play.call.kind === 'special_teams')) {
      const row = totals.redZoneKicking.earlyFourthDown[play.yardsLeft - 1];
      if (row) {
        row.snaps += 1;
        row.attempts += Number(play.playType === 'field goal');
      }
    }
    if ((play.down === 3 || play.down === 4) && (play.playType === 'run' || play.playType === 'pass')) {
      const converted = play.result !== 'interception' && play.result !== 'fumble'
        && (play.result === 'touchdown' || play.yardsGained >= play.yardsLeft);
      if (play.down === 3) {
        totals.thirdDownAttempts += 1;
        totals.thirdDownConversions += Number(converted);
      } else {
        totals.fourthDownAttempts += 1;
        totals.fourthDownConversions += Number(converted);
      }
      if (play.call.kind === 'scrimmage' && play.timing.kind === 'regulation'
        && play.startingFP < 80 && play.yardsLeft >= 1 && play.yardsLeft <= 3) {
        const row = totals.openFieldShortYardage[(play.down - 3) * 3 + play.yardsLeft - 1][play.playType];
        row.attempts += 1;
        row.conversions += Number(converted);
      }
    }
    if (play.call.kind === 'scrimmage') {
      const yardsToGoal = 100 - play.startingFP;
      if (play.timing.kind === 'regulation' && play.playType === 'run' && yardsToGoal > 20) {
        const counts = totals.openFieldRushing;
        counts.attempts += 1;
        counts.zeroOrNegative += Number(play.yardsGained <= 0);
        counts.gainsAtLeast10 += Number(play.yardsGained >= 10);
        counts.gainsAtLeast20 += Number(play.yardsGained >= 20);
        counts.gainsAtLeast40 += Number(play.yardsGained >= 40);
        counts.gainsAtLeast60 += Number(play.yardsGained >= 60);
        counts.touchdowns += Number(play.result === 'touchdown');
      }
      const goalToGo = play.timing.kind === 'regulation' && play.yardsLeft === yardsToGoal
        ? totals.goalToGo[yardsToGoal - 1]
        : undefined;
      if (goalToGo && (play.playType === 'run' || play.playType === 'pass')) {
        const counts = goalToGo[play.playType];
        counts.attempts += 1;
        if (play.result === 'touchdown') counts.touchdowns += 1;
      }
      const concept = conceptTotals.get(play.call.offense)!;
      recordPlayMetric(concept, play);
      recordPlayMetric(defensiveTotals.get(play.call.defense)!, play);
      recordPlayMetric(matchupTotals.get(play.call.defense)!.get(play.call.offense)!, play);
    }
  }
};

export const summarizeConcepts = (
  totals: Map<OffensiveConcept, ConceptTotal>,
): ConceptMetrics => Object.fromEntries(
  OFFENSIVE_CONCEPTS.map(concept => {
    const total = totals.get(concept)!;
    return [concept, {
      calls: total.calls,
      yardsPerPlay: average(total.yards, total.calls),
      successRate: average(total.successes, total.calls),
      explosiveRate: average(total.explosives, total.calls),
      negativePlayRate: average(total.negativePlays, total.calls),
      turnoverRate: average(total.turnovers, total.calls),
      fumbleRate: average(total.fumbles, total.runs),
      completionRate: average(total.completions, total.passes),
      sackRate: average(total.sacks, total.passes),
      interceptionRate: average(total.interceptions, total.passes),
      yardsPerCompletion: average(total.completionYards, total.completions),
      completedPassExplosiveRate: average(
        total.completedPassExplosives,
        total.completions,
      ),
    }];
  }),
) as ConceptMetrics;

export const summarizeDefensiveTotals = <Key extends string>(
  keys: readonly Key[],
  totals: Map<Key, ConceptTotal>,
) => Object.fromEntries(keys.map(key => {
  const total = totals.get(key)!;
  return [key, {
    calls: total.calls,
    yardsPerPlay: average(total.yards, total.calls),
    successRate: average(total.successes, total.calls),
    explosiveRate: average(total.explosives, total.calls),
    negativePlayRate: average(total.negativePlays, total.calls),
    turnoverRate: average(total.turnovers, total.calls),
    fumbleRate: average(total.fumbles, total.runs),
    completionRate: average(total.completions, total.passes),
    sackRate: average(total.sacks, total.passes),
    interceptionRate: average(total.interceptions, total.passes),
    yardsPerCompletion: average(total.completionYards, total.completions),
    completedPassExplosiveRate: average(
      total.completedPassExplosives,
      total.completions,
    ),
  }];
})) as Record<Key, ConceptMetric>;

export const summarizeDefensiveMatchups = (
  totals: Map<DefensiveIntent, Map<OffensiveConcept, ConceptTotal>>,
): DefensiveMatchupMetrics => Object.fromEntries(DEFENSIVE_INTENTS.map(intent => [
  intent,
  summarizeDefensiveTotals(OFFENSIVE_CONCEPTS, totals.get(intent)!),
])) as DefensiveMatchupMetrics;

export const summarizeDistribution = (values: readonly number[]): DistributionSummary => ({
  mean: average(values.reduce((total, value) => total + value, 0), values.length),
  standardDeviation: populationStandardDeviation(values),
  p10: percentile(values, 0.10),
  p25: percentile(values, 0.25),
  p50: percentile(values, 0.50),
  p75: percentile(values, 0.75),
  p90: percentile(values, 0.90),
  p95: percentile(values, 0.95),
});

export const summarizeEqualTeams = (totals: EqualTeamTotals): EqualTeamMetrics => ({
  combinedPointsPerGame: average(totals.points, totals.games),
  resolvedPlaysPerGame: average(totals.plays, totals.games),
  scrimmagePlaysPerGame: average(totals.scrimmagePlays, totals.games),
  offensiveYardsPerGame: average(totals.offensiveYards, totals.games),
  yardsPerPlay: average(totals.offensiveYards, totals.scrimmagePlays),
  drivesPerGame: average(totals.drives, totals.games),
  threeAndOutsPerGame: average(totals.threeAndOuts, totals.games),
  threeAndOutRate: average(totals.threeAndOuts, totals.drives),
  driveEndings: Object.fromEntries(DRIVE_ENDING_CATEGORIES.map(category => [
    category,
    {
      perGame: average(totals.driveEndings[category], totals.games),
      share: average(totals.driveEndings[category], totals.drives),
    },
  ])) as EqualTeamMetrics['driveEndings'],
  passPlayShare: average(totals.passes, totals.passes + totals.runs),
  completionRate: average(totals.completions, totals.passAttempts),
  sackRate: average(totals.sacks, totals.passes),
  interceptionRate: average(totals.interceptions, totals.passAttempts),
  fumbleRate: average(totals.fumbles, totals.runs),
  rushingYardsPerAttempt: average(
    totals.rushingYards,
    totals.runs + totals.sacks,
  ),
  passingYardsPerAttempt: average(totals.passingYards, totals.passAttempts),
  passingYardsPerCompletion: average(totals.passingYards, totals.completions),
  puntsPerGame: average(totals.punts, totals.games),
  fieldGoalAttemptsPerGame: average(totals.fieldGoals, totals.games),
  madeFieldGoalsPerGame: average(totals.madeFieldGoals, totals.games),
  fieldGoalMakeRate: average(totals.madeFieldGoals, totals.fieldGoals),
  touchdownsPerGame: average(totals.touchdowns, totals.games),
  returnTouchdownsPerGame: {
    kickoff: average(totals.returnTouchdowns.kickoff, totals.games),
    punt: average(totals.returnTouchdowns.punt, totals.games),
    interception: average(totals.returnTouchdowns.interception, totals.games),
  },
  onsideKicks: {
    ...totals.onsideKicks,
    perGame: average(totals.onsideKicks.attempts, totals.games),
    recoveryRate: average(totals.onsideKicks.recoveries, totals.onsideKicks.attempts),
  },
  turnoversPerGame: average(totals.interceptions + totals.fumblesLost, totals.games),
  fumblesLostPerGame: average(totals.fumblesLost, totals.games),
  thirdDownAttemptsPerGame: average(totals.thirdDownAttempts, totals.games),
  thirdDownConversionRate: average(
    totals.thirdDownConversions,
    totals.thirdDownAttempts,
  ),
  fourthDownAttemptsPerGame: average(totals.fourthDownAttempts, totals.games),
  fourthDownConversionRate: average(
    totals.fourthDownConversions,
    totals.fourthDownAttempts,
  ),
  redZoneTripsPerGame: average(totals.redZoneTrips, totals.games),
  redZoneScoringRate: average(totals.redZoneScores, totals.redZoneTrips),
  redZoneTouchdownRate: average(totals.redZoneTouchdowns, totals.redZoneTrips),
  redZoneKicking: totals.redZoneKicking,
  goalToGo: totals.goalToGo,
  openFieldShortYardage: totals.openFieldShortYardage,
  openFieldRushing: totals.openFieldRushing,
  overtimeGameRate: average(totals.overtimeGames, totals.games),
  fieldPosition: {
    minimum: totals.minimumFieldPosition,
    maximum: totals.maximumFieldPosition,
    invalidCount: totals.invalidFieldPositions,
  },
});

export const summarizeEqualTeamDistributions = (
  totals: EqualTeamTotals,
): EqualTeamDistributions => {
  const samples = totals.samples;
  const share = (values: readonly number[], predicate: (value: number) => boolean) =>
    average(values.filter(predicate).length, values.length);
  return {
    combinedPoints: summarizeDistribution(samples.combinedPoints),
    margin: summarizeDistribution(samples.margins),
    offensiveYards: summarizeDistribution(samples.offensiveYards),
    scrimmagePlays: summarizeDistribution(samples.scrimmagePlays),
    touchdowns: summarizeDistribution(samples.touchdowns),
    turnovers: summarizeDistribution(samples.turnovers),
    punts: summarizeDistribution(samples.punts),
    resultShares: {
      marginAtMostThree: share(samples.margins, value => value <= 3),
      marginAtMostEight: share(samples.margins, value => value <= 8),
      marginAtLeastTwenty: share(samples.margins, value => value >= 20),
      marginAtLeastThirty: share(samples.margins, value => value >= 30),
      shutout: average(samples.shutouts, totals.games),
      combinedAtLeastSeventy: share(samples.combinedPoints, value => value >= 70),
      combinedAtMostThirty: share(samples.combinedPoints, value => value <= 30),
    },
  };
};

export const buildCalibrationSummary = (
  metrics: EqualTeamMetrics,
  distributions: EqualTeamDistributions,
) => {
  const productionValues: Record<string, number> = {
    scrimmagePlaysPerGame: metrics.scrimmagePlaysPerGame,
    offensiveYardsPerGame: metrics.offensiveYardsPerGame,
    yardsPerPlay: metrics.yardsPerPlay,
    touchdownsPerGame: metrics.touchdownsPerGame,
    puntsPerGame: metrics.puntsPerGame,
    madeFieldGoalsPerGame: metrics.madeFieldGoalsPerGame,
    fieldGoalMakeRate: metrics.fieldGoalMakeRate,
    turnoversPerGame: metrics.turnoversPerGame,
    fumblesLostPerGame: metrics.fumblesLostPerGame,
    passPlayShare: metrics.passPlayShare,
    completionRate: metrics.completionRate,
    sackRate: metrics.sackRate,
    interceptionRate: metrics.interceptionRate,
    rushingYardsPerAttempt: metrics.rushingYardsPerAttempt,
    passingYardsPerAttempt: metrics.passingYardsPerAttempt,
    passingYardsPerCompletion: metrics.passingYardsPerCompletion,
    thirdDownAttemptsPerGame: metrics.thirdDownAttemptsPerGame,
    thirdDownConversionRate: metrics.thirdDownConversionRate,
    fourthDownAttemptsPerGame: metrics.fourthDownAttemptsPerGame,
    fourthDownConversionRate: metrics.fourthDownConversionRate,
    redZoneScoringRate: metrics.redZoneScoringRate,
    redZoneTouchdownRate: metrics.redZoneTouchdownRate,
  };
  const scoreValues: Record<string, number> = {
    combinedPointsMean: distributions.combinedPoints.mean,
    combinedPointsStandardDeviation: distributions.combinedPoints.standardDeviation,
    combinedPointsP10: distributions.combinedPoints.p10,
    combinedPointsP25: distributions.combinedPoints.p25,
    combinedPointsP50: distributions.combinedPoints.p50,
    combinedPointsP75: distributions.combinedPoints.p75,
    combinedPointsP90: distributions.combinedPoints.p90,
    combinedPointsP95: distributions.combinedPoints.p95,
    marginMean: distributions.margin.mean,
    marginStandardDeviation: distributions.margin.standardDeviation,
    marginP25: distributions.margin.p25,
    marginP50: distributions.margin.p50,
    marginP75: distributions.margin.p75,
    marginP90: distributions.margin.p90,
    marginP95: distributions.margin.p95,
    marginAtMostThreeShare: distributions.resultShares.marginAtMostThree,
    marginAtMostEightShare: distributions.resultShares.marginAtMostEight,
    marginAtLeastTwentyShare: distributions.resultShares.marginAtLeastTwenty,
    marginAtLeastThirtyShare: distributions.resultShares.marginAtLeastThirty,
    shutoutShare: distributions.resultShares.shutout,
    combinedAtLeastSeventyShare: distributions.resultShares.combinedAtLeastSeventy,
    combinedAtMostThirtyShare: distributions.resultShares.combinedAtMostThirty,
  };
  const buildGroup = (
    group: keyof typeof SIM_CALIBRATION_BENCHMARK.targets,
    values: Record<string, number>,
  ) => {
    const targets = SIM_CALIBRATION_BENCHMARK.targets[group];
    return Object.fromEntries(Object.keys(targets).sort().map(key => {
      const value = values[key];
      if (!Number.isFinite(value)) {
        throw new Error(`Simulation metric ${group}.${key} must be finite. Received ${value}.`);
      }
      return [key, measureCalibration(value, targets[key])];
    }));
  };
  const { targets: _targets, ...benchmark } = SIM_CALIBRATION_BENCHMARK;
  const calibration: CalibrationSummary = {
    benchmark,
    production: buildGroup('production', productionValues),
    scoreDistribution: buildGroup('scoreDistribution', scoreValues),
  };
  const gaps = (['production', 'scoreDistribution'] as const).flatMap(group => (
    Object.entries(calibration[group])
      .filter(([, measurement]) => measurement.status !== 'aligned')
      .map(([key, measurement]) => `${group}.${key}:${measurement.status}`)
  )).sort();
  return { calibration, gaps };
};

export const summarizeTries = (totals: EqualTeamTotals): TryMetrics => ({
  touchdownDrives: {
    sixPoints: totals.touchdownDriveSixes,
    sevenPoints: totals.touchdownDriveSevens,
    eightPoints: totals.touchdownDriveEights,
  },
  extraPoints: {
    attempts: totals.extraPointAttempts,
    made: totals.extraPointsMade,
    makeRate: average(totals.extraPointsMade, totals.extraPointAttempts),
  },
  twoPoints: {
    attempts: totals.twoPointAttempts,
    made: totals.twoPointsMade,
    conversionRate: average(totals.twoPointsMade, totals.twoPointAttempts),
  },
  skippedTries: totals.skippedTries,
  automaticDecisionReasons: {
    ordinaryExtraPoint: totals.ordinaryExtraPointDecisions,
    regulationTwoPoint: totals.regulationTwoPointDecisions,
    firstOvertimeTieTwoPoint: totals.firstOvertimeTieTwoPointDecisions,
    mandatorySecondOvertimeTwoPoint: totals.mandatorySecondOvertimeTwoPointDecisions,
    shootoutTwoPoint: totals.shootoutTwoPointDecisions,
  },
  overtimeGamesEndingByPeriod: Object.fromEntries(
    [...totals.overtimeGamesEndingByPeriod.entries()]
      .sort(([left], [right]) => left - right)
      .map(([period, games]) => [String(period), games]),
  ),
});

export const summarizeClock = (totals: EqualTeamTotals): ClockMetrics => ({
  byCategory: Object.fromEntries(
    (Object.keys(totals.timingCategories) as TimingCategory[]).map(category => {
      const timing = totals.timingCategories[category];
      return [category, {
        plays: timing.plays,
        averageLiveBallSeconds: average(timing.liveBallSeconds, timing.plays),
        averageElapsedSeconds: average(timing.elapsedSeconds, timing.plays),
      }];
    }),
  ) as ClockMetrics['byCategory'],
  runningAfterShare: average(totals.runningAfter, totals.regulationPlays),
  stoppedAfterShare: average(totals.stoppedAfter, totals.regulationPlays),
  firstDownStopsPerGame: average(totals.firstDownStops, totals.games),
  outOfBoundsStopsPerGame: average(totals.outOfBoundsStops, totals.games),
  twoMinuteTimeoutsPerGame: average(totals.twoMinuteTimeouts, totals.games),
  periodEventsPerGame: {
    endOfQuarter: average(totals.endOfQuarterEvents, totals.games),
    halftime: average(totals.halftimeEvents, totals.games),
    endOfRegulation: average(totals.endOfRegulationEvents, totals.games),
  },
  regulationTimeOfPossessionSecondsPerGame: average(
    totals.regulationElapsedSeconds,
    totals.games,
  ),
  management: {
    tempo: Object.fromEntries(
      (['normal', 'hurry_up', 'chew_clock'] as ClockTempo[]).map(tempo => {
        const total = totals.tempo[tempo];
        return [tempo, {
          plays: total.plays,
          averageElapsedSeconds: average(total.elapsedSeconds, total.plays),
          averageRunoffSeconds: average(total.runoffSeconds, total.runoffPlays),
        }];
      }),
    ) as ClockMetrics['management']['tempo'],
    chargedTimeoutsPerGame: average(totals.chargedTimeouts, totals.games),
    offenseTimeoutsPerGame: average(totals.offenseTimeouts, totals.games),
    defenseTimeoutsPerGame: average(totals.defenseTimeouts, totals.games),
    firstHalfTimeoutsPerGame: average(totals.firstHalfTimeouts, totals.games),
    secondHalfTimeoutsPerGame: average(totals.secondHalfTimeouts, totals.games),
    spikesPerGame: average(totals.spikes, totals.games),
    kneelsPerGame: average(totals.kneels, totals.games),
    timeSavedPerGame: average(totals.timeoutSecondsSaved, totals.games),
  },
});
