import type {
  DriveResult,
  GameDetailRecord,
  GameRecord,
  HistoricalPlayerRecord,
  PlayResult,
  PlayTiming,
  PlayerRecord,
  PlayerSeasonStats,
  PlayType,
} from '../types/db';
import { isPlayerStatValue, PLAYER_STAT_KEYS } from '../domain/utils/playerStatTotals';
import {
  PARTICIPANT_ROLES,
  hasCoherentFumbleParticipants,
  participantRuleForPlay,
  requiredParticipantRoles,
} from '../domain/sim/participantRules';
import { isPlayCall, validatePlayCall } from '../domain/sim/concepts';
import { tryResultMatchesCall, twoPointSucceeded } from '../domain/sim/conversions';
import { scoredOnPlay } from '../domain/sim/driveScoring';
import { isOnsideKickResult } from '../domain/sim/kickoffs';
import { isDefensiveReturnTouchdown, isDefensiveReturnTry, returnScored } from '../domain/sim/returns';
import { GameDataIntegrityError } from './gameDataIntegrityError';

const DETAIL_KEYS = ['gameId', 'year', 'drives', 'teamStats', 'playerStats'] as const;
const TEAM_COUNT_KEYS = [
  'firstDowns', 'turnovers', 'plays', 'runAttempts', 'passAttempts',
  'sacksAllowed', 'explosivePlays', 'timeOfPossessionSeconds',
] as const;
const TEAM_STAT_KEYS = [
  ...TEAM_COUNT_KEYS, 'passYards', 'rushYards', 'thirdDown', 'fourthDown', 'redZone',
] as const;
const DRIVE_KEYS = [
  'driveNum',
  'offenseId',
  'defenseId',
  'startingFP',
  'result',
  'points',
  'scoreAAfter',
  'scoreBAfter',
  'plays',
] as const;
const PLAY_KEYS = [
  'startingFP',
  'down',
  'yardsLeft',
  'playType',
  'yardsGained',
  'puntYards',
  'return',
  'result',
  'text',
  'header',
  'scoreA',
  'scoreB',
  'call',
  'participants',
  'timing',
] as const;
const LOG_KEYS = ['playerId', ...PLAYER_STAT_KEYS] as const;
const PLAY_TYPES: readonly PlayType[] = [
  'run',
  'pass',
  'field goal',
  'punt',
  'kickoff',
  'extra point',
];
const PLAY_RESULTS: readonly PlayResult[] = [
  'run',
  'pass',
  'sack',
  'interception',
  'incomplete pass',
  'fumble',
  'fumble recovered by offense',
  'touchdown',
  'made field goal',
  'missed field goal',
  'punt',
  'kickoff return',
  'touchback',
  'onside kick recovered by kicking team',
  'onside kick recovered by receiving team',
  'spike',
  'kneel',
  'made extra point',
  'missed extra point',
  'made two point run',
  'made two point pass',
  'failed two point run',
  'failed two point pass',
  'failed two point incomplete',
  'failed two point sack',
  'failed two point interception',
  'failed two point fumble',
];
const DRIVE_RESULTS: readonly DriveResult[] = [
  'touchdown',
  'defensive return touchdown',
  'interception',
  'fumble',
  'safety',
  'turnover on downs',
  'made field goal',
  'missed field goal',
  'punt',
  'onside kick recovered by kicking team',
  'end of half',
  'end of game',
  'made two point run',
  'made two point pass',
  'failed two point run',
  'failed two point pass',
  'failed two point incomplete',
  'failed two point sack',
  'failed two point interception',
  'failed two point fumble',
];
const CLOCK_EVENTS = [
  'two_minute_timeout',
  'end_of_quarter',
  'halftime',
  'end_of_regulation',
] as const;
function fail(message: string): never {
  throw new GameDataIntegrityError('INVALID_GAME_DETAIL_RECORD', message);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const hasExactKeys = (
  value: Record<string, unknown>,
  keys: readonly string[],
) => {
  const actual = Object.keys(value);
  return actual.length === keys.length && actual.every(key => keys.includes(key));
};

const isPositiveInteger = (value: unknown): value is number =>
  Number.isInteger(value) && Number(value) > 0;

const isNonnegativeInteger = (value: unknown): value is number =>
  Number.isInteger(value) && Number(value) >= 0;

const isInteger = (value: unknown): value is number => Number.isInteger(value);

const isConversionCount = (value: unknown, made: string, attempts: string) =>
  isRecord(value)
  && hasExactKeys(value, [made, attempts])
  && isNonnegativeInteger(value[made])
  && isNonnegativeInteger(value[attempts])
  && value[made] <= value[attempts];

const isTeamGameStats = (value: unknown) =>
  isRecord(value)
  && hasExactKeys(value, TEAM_STAT_KEYS)
  && TEAM_COUNT_KEYS.every(key => isNonnegativeInteger(value[key]))
  && isInteger(value.passYards)
  && isInteger(value.rushYards)
  && isConversionCount(value.thirdDown, 'made', 'attempts')
  && isConversionCount(value.fourthDown, 'made', 'attempts')
  && isConversionCount(value.redZone, 'tds', 'trips');

const isNonemptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

const isClockSnapshot = (value: unknown) => isRecord(value)
  && hasExactKeys(value, ['quarter', 'secondsLeft', 'running'])
  && Number.isInteger(value.quarter)
  && Number(value.quarter) >= 1
  && Number(value.quarter) <= 4
  && Number.isInteger(value.secondsLeft)
  && Number(value.secondsLeft) >= 0
  && Number(value.secondsLeft) <= 900
  && typeof value.running === 'boolean';

const isPlayTiming = (value: unknown): value is PlayTiming => {
  if (!isRecord(value) || typeof value.kind !== 'string') return false;
  if (value.kind === 'overtime') {
    return hasExactKeys(value, ['kind', 'period', 'outOfBounds'])
      && isPositiveInteger(value.period)
      && typeof value.outOfBounds === 'boolean';
  }
  if (value.kind === 'try') {
    if (value.context === 'regulation') {
      return hasExactKeys(value, ['kind', 'context', 'quarter', 'secondsLeft'])
        && Number.isInteger(value.quarter)
        && Number(value.quarter) >= 1
        && Number(value.quarter) <= 4
        && Number.isInteger(value.secondsLeft)
        && Number(value.secondsLeft) >= 0
        && Number(value.secondsLeft) <= 900;
    }
    return value.context === 'overtime'
      && hasExactKeys(value, ['kind', 'context', 'period'])
      && isPositiveInteger(value.period);
  }
  if (
    value.kind !== 'regulation'
    || !hasExactKeys(value, [
      'kind',
      'start',
      'end',
      'elapsedSeconds',
      'outOfBounds',
      'tempo',
      'eventAfter',
      'chargedTimeoutAfter',
    ])
    || !isClockSnapshot(value.start)
    || !isClockSnapshot(value.end)
    || !isNonnegativeInteger(value.elapsedSeconds)
    || typeof value.outOfBounds !== 'boolean'
    || !['normal', 'hurry_up', 'chew_clock'].includes(String(value.tempo))
    || !(value.eventAfter === null
      || CLOCK_EVENTS.includes(value.eventAfter as typeof CLOCK_EVENTS[number]))
    || !(value.chargedTimeoutAfter === null
      || value.chargedTimeoutAfter === 'offense'
      || value.chargedTimeoutAfter === 'defense')
    || (value.eventAfter !== null && value.chargedTimeoutAfter !== null)
  ) return false;
  const start = value.start as Record<string, unknown>;
  const end = value.end as Record<string, unknown>;
  if (
    start.quarter !== end.quarter
    || Number(start.secondsLeft) - Number(end.secondsLeft) !== value.elapsedSeconds
  ) return false;
  if ((value.eventAfter !== null || value.chargedTimeoutAfter !== null)
    && end.running !== false) return false;
  if (value.eventAfter === 'two_minute_timeout') {
    return (end.quarter === 2 || end.quarter === 4)
      && Number(end.secondsLeft) <= 120
      && Number(end.secondsLeft) > 0;
  }
  if (value.eventAfter === 'end_of_quarter') {
    return (end.quarter === 1 || end.quarter === 3) && end.secondsLeft === 0;
  }
  if (value.eventAfter === 'halftime') return end.quarter === 2 && end.secondsLeft === 0;
  if (value.eventAfter === 'end_of_regulation') {
    return end.quarter === 4 && end.secondsLeft === 0;
  }
  return Number(end.secondsLeft) > 0;
};

const isPlayParticipants = (value: unknown) => isRecord(value)
  && hasExactKeys(value, PARTICIPANT_ROLES)
  && PARTICIPANT_ROLES.every(role =>
    value[role] === null || isPositiveInteger(value[role]),
  );

const isBallReturn = (value: unknown) => value === null || (
  isRecord(value)
  && hasExactKeys(value, ['startFP', 'yards'])
  && isPositiveInteger(value.startFP)
  && value.startFP < 100
  && isNonnegativeInteger(value.yards)
  && value.startFP + value.yards <= 100
);

const playResultMatchesCall = (play: GameDetailRecord['drives'][number]['plays'][number]) => {
  if (play.call.kind === 'kickoff') {
    if (play.call.attempt === 'onside') return play.return === null && isOnsideKickResult(play.result);
    return play.result === (returnScored(play.return) ? 'touchdown' : play.return ? 'kickoff return' : 'touchback');
  }
  if (play.call.kind === 'clock_management') return play.result === play.call.action;
  if (play.call.kind === 'try') return tryResultMatchesCall(play.call, play.result);
  if (play.call.kind === 'special_teams') {
    return play.call.concept === 'punt'
      ? play.result === 'punt'
      : play.result === 'made field goal' || play.result === 'missed field goal';
  }
  if (play.playType === 'run') {
    return play.result === 'run'
      || play.result === 'fumble'
      || play.result === 'fumble recovered by offense'
      || play.result === 'touchdown';
  }
  return play.playType === 'pass' && (
    play.result === 'pass'
    || play.result === 'sack'
    || play.result === 'interception'
    || play.result === 'incomplete pass'
    || play.result === 'touchdown'
  );
};

const driveResultMatchesFinalPlay = (
  drive: GameDetailRecord['drives'][number],
) => {
  const play = drive.plays[drive.plays.length - 1];
  if (drive.result === 'touchdown') return play.result === 'touchdown' || play.call.kind === 'try';
  if (drive.result === 'defensive return touchdown') {
    return isDefensiveReturnTouchdown(play) || play.call.kind === 'try';
  }
  if (drive.result === 'made field goal' || drive.result === 'missed field goal'
    || drive.result === 'punt' || drive.result === 'interception'
    || drive.result === 'fumble' || drive.result === 'onside kick recovered by kicking team') {
    return play.result === drive.result;
  }
  if (drive.result === 'safety') {
    return play.startingFP + play.yardsGained < 1;
  }
  if (drive.result === 'turnover on downs') {
    return play.down === 4 && play.yardsGained < play.yardsLeft;
  }
  if (drive.result === 'end of half' || drive.result === 'end of game') {
    return play.timing.kind === 'regulation'
      && play.timing.end.secondsLeft === 0;
  }
  return play.call.kind === 'try' && play.result === drive.result;
};

function assertDetailShape(value: unknown): asserts value is GameDetailRecord {
  if (!isRecord(value) || !hasExactKeys(value, DETAIL_KEYS)) {
    fail('Saved game detail has missing or unknown fields.');
  }
  const detail = value as Record<string, unknown>;
  if (
    !isPositiveInteger(detail.gameId)
    || !isPositiveInteger(detail.year)
    || !Array.isArray(detail.drives)
    || !Array.isArray(detail.playerStats)
    || detail.playerStats.length === 0
  ) fail('Saved game detail contains an invalid top-level value.');
  const { teamStats } = detail;
  if (!isRecord(teamStats) || !hasExactKeys(teamStats, ['teamA', 'teamB'])
    || !isTeamGameStats(teamStats.teamA) || !isTeamGameStats(teamStats.teamB)) {
    fail('Saved game detail has invalid team box scores.');
  }

  let previousDriveNum = -1;
  for (const rawDrive of detail.drives as unknown[]) {
    if (!isRecord(rawDrive) || !hasExactKeys(rawDrive, DRIVE_KEYS)) {
      fail('Saved game detail drive has missing or unknown fields.');
    }
    if (
      !isNonnegativeInteger(rawDrive.driveNum)
      || Number(rawDrive.driveNum) <= previousDriveNum
      || !isPositiveInteger(rawDrive.offenseId)
      || !isPositiveInteger(rawDrive.defenseId)
      || rawDrive.offenseId === rawDrive.defenseId
      || !Number.isInteger(rawDrive.startingFP)
      || Number(rawDrive.startingFP) < 1
      || Number(rawDrive.startingFP) > 99
      || !DRIVE_RESULTS.includes(rawDrive.result as DriveResult)
      || !isNonnegativeInteger(rawDrive.points)
      || Number(rawDrive.points) > 8
      || !isNonnegativeInteger(rawDrive.scoreAAfter)
      || !isNonnegativeInteger(rawDrive.scoreBAfter)
      || !Array.isArray(rawDrive.plays)
      || rawDrive.plays.length === 0
    ) fail('Saved game detail drive contains an invalid field value.');
    previousDriveNum = Number(rawDrive.driveNum);

    for (const rawPlay of rawDrive.plays as unknown[]) {
      if (!isRecord(rawPlay) || !hasExactKeys(rawPlay, PLAY_KEYS)) {
        fail('Saved game detail play has missing or unknown fields.');
      }
      if (
        !Number.isInteger(rawPlay.startingFP)
        || Number(rawPlay.startingFP) < 1
        || Number(rawPlay.startingFP) > 99
        || !Number.isInteger(rawPlay.down)
        || Number(rawPlay.down) < 1
        || Number(rawPlay.down) > 4
        || !isPositiveInteger(rawPlay.yardsLeft)
        || Number(rawPlay.yardsLeft) > 99
        || !PLAY_TYPES.includes(rawPlay.playType as PlayType)
        || !isInteger(rawPlay.yardsGained)
        || (rawPlay.puntYards !== null && !isPositiveInteger(rawPlay.puntYards))
        || !isBallReturn(rawPlay.return)
        || !PLAY_RESULTS.includes(rawPlay.result as PlayResult)
        || !isNonemptyString(rawPlay.text)
        || !isNonemptyString(rawPlay.header)
        || !isNonnegativeInteger(rawPlay.scoreA)
        || !isNonnegativeInteger(rawPlay.scoreB)
        || !isPlayCall(rawPlay.call)
        || !isPlayParticipants(rawPlay.participants)
        || !isPlayTiming(rawPlay.timing)
      ) fail('Saved game detail play contains an invalid field value.');
    }
  }

  const playerIds = new Set<number>();
  for (const rawLog of detail.playerStats as unknown[]) {
    if (!isRecord(rawLog) || !hasExactKeys(rawLog, LOG_KEYS)) {
      fail('Saved player-game row has missing or unknown fields.');
    }
    if (!isPositiveInteger(rawLog.playerId) || playerIds.has(rawLog.playerId)) {
      fail('Saved player-game rows contain an invalid or duplicate player ID.');
    }
    playerIds.add(rawLog.playerId);
    for (const key of PLAYER_STAT_KEYS) {
      if (!isPlayerStatValue(key, rawLog[key])) {
        fail('Saved player-game row contains an invalid statistic.');
      }
    }
  }
}

const assertDetailSemantics = (detail: GameDetailRecord) => {
  let previousTiming: PlayTiming | null = null;
  let previousRegulation: Extract<PlayTiming, { kind: 'regulation' }> | null = null;
  let overtimeStarted = false;
  const timeoutUses = new Map<string, number>();
  const overtimePossessions = new Map<number, number>();

  for (const [driveIndex, drive] of detail.drives.entries()) {
    const firstPlay = drive.plays[0];
    if (firstPlay.startingFP !== drive.startingFP || !driveResultMatchesFinalPlay(drive)) {
      fail('Saved game detail has an incoherent drive ending.');
    }
    const overtimePeriod = firstPlay.timing.kind === 'overtime'
      ? firstPlay.timing.period
      : firstPlay.timing.kind === 'try' && firstPlay.timing.context === 'overtime'
        ? firstPlay.timing.period
        : null;
    const overtimePossession = overtimePeriod === null
      ? null
      : overtimePossessions.get(overtimePeriod) ?? 0;
    if (overtimePeriod !== null) {
      overtimePossessions.set(overtimePeriod, overtimePossession! + 1);
    }

    const touchdownIndex = drive.plays.findIndex(play => (
      play.result === 'touchdown' || isDefensiveReturnTouchdown(play)
    ));
    const tryIndex = drive.plays.findIndex(play => play.call.kind === 'try');
    if (touchdownIndex >= 0) {
      const touchdown = drive.plays[touchdownIndex];
      const defensive = isDefensiveReturnTouchdown(touchdown);
      const tryPlay = tryIndex >= 0 ? drive.plays[tryIndex] : null;
      if (defensive && overtimePeriod !== null && tryPlay) {
        fail('Saved game detail has a try after an overtime defensive touchdown.');
      }
      if (tryPlay && (tryIndex !== touchdownIndex + 1 || tryIndex !== drive.plays.length - 1)) {
        fail('Saved game detail has a try outside the end of its touchdown drive.');
      }
      if (!tryPlay) {
        const terminalRegulation = touchdown.timing.kind === 'regulation'
          && touchdown.timing.end.quarter === 4
          && touchdown.timing.end.secondsLeft === 0;
        const terminalOvertime = overtimePeriod !== null && (overtimePossession === 1 || defensive);
        if (!terminalRegulation && !terminalOvertime) {
          fail('Saved game detail has a touchdown without a required try.');
        }
      }
      const expectedPoints = !tryPlay || tryPlay.call.kind !== 'try'
        ? 6
        : tryPlay.call.attempt === 'extra_point'
          ? tryPlay.result === 'made extra point' ? 7 : 6
          : twoPointSucceeded(tryPlay.result) ? 8 : 6;
      if (drive.points !== (defensive ? 0 : expectedPoints)
        || drive.result !== (defensive ? 'defensive return touchdown' : 'touchdown')) {
        fail('Saved game detail has incoherent touchdown-drive scoring.');
      }
    } else if (drive.result === 'touchdown' || drive.result === 'defensive return touchdown') {
      fail('Saved game detail has a scoring drive without a touchdown.');
    } else if (tryIndex >= 0) {
      const tryPlay = drive.plays[tryIndex];
      if (tryPlay.call.kind !== 'try') {
        fail('Saved game detail has an incoherent try call.');
      }
      const shootout = overtimePeriod !== null
        && overtimePeriod >= 3
        && drive.plays.length === 1
        && tryPlay.call.kind === 'try'
        && tryPlay.call.attempt === 'two_point';
      if (!shootout) fail('Saved game detail has a try without a touchdown.');
      const expectedPoints = twoPointSucceeded(tryPlay.result) ? 2 : 0;
      if (drive.points !== expectedPoints || drive.result !== tryPlay.result) {
        fail('Saved game detail has incoherent overtime-try scoring.');
      }
    }
    if (overtimePeriod !== null && overtimePeriod >= 3 && !(
      drive.plays.length === 1
      && firstPlay.call.kind === 'try'
      && firstPlay.call.attempt === 'two_point'
    )) fail('Saved game detail has an invalid third-or-later overtime possession.');

    let previousPlayInDrive: (typeof drive.plays)[number] | null = null;
    for (const play of drive.plays) {
      if (validatePlayCall(play.call, play.down, play.playType).length) {
        fail('Saved game detail has an invalid play call.');
      }
      if (!playResultMatchesCall(play)) {
        fail('Saved game detail has a result that disagrees with its play call.');
      }
      if (play.return !== null && !(play.call.kind === 'kickoff'
        || play.result === 'punt' || play.result === 'interception')) {
        fail('Saved game detail has a return on a play without a change of possession.');
      }
      if (play.result === 'punt') {
        if (play.puntYards === null || play.startingFP + play.puntYards > 100
          || play.yardsGained !== 0
          || (play.return !== null && play.return.startFP !== 100 - play.startingFP - play.puntYards)) {
          fail('Saved game detail has an incoherent punt distance or return spot.');
        }
      } else if (play.puntYards !== null) {
        fail('Saved game detail has a punt distance on a non-punt play.');
      }
      if (play.call.kind === 'kickoff'
        && (play !== firstPlay || play.down !== 1 || play.yardsGained !== 0
          || play.timing.kind !== 'regulation')) {
        fail('Saved game detail has an invalid kickoff.');
      }
      if (play.call.kind === 'kickoff' && play.return !== null) {
        const { startFP, yards } = play.return;
        if (play.startingFP !== (returnScored(play.return) ? startFP : startFP + yards)) {
          fail('Saved game detail has an incoherent kickoff return spot.');
        }
      }
      if (play.result === 'onside kick recovered by kicking team') {
        if (drive.result !== play.result || drive.plays.length !== 1 || play.timing.kind !== 'regulation') {
          fail('Saved game detail continues a drive after the kicking team recovers.');
        }
        if (play.timing.eventAfter !== 'halftime' && play.timing.eventAfter !== 'end_of_regulation') {
          const next = detail.drives[driveIndex + 1];
          if (!next || next.offenseId !== drive.defenseId || next.startingFP !== 100 - play.startingFP) {
            fail('Saved game detail has an incoherent onside recovery possession.');
          }
        }
      }
      if (play.result === 'onside kick recovered by receiving team'
        && drive.plays.length > 1 && drive.plays[1].startingFP !== play.startingFP) {
        fail('Saved game detail has an incoherent onside recovery spot.');
      }
      if (play.result === 'fumble'
        && (play !== drive.plays[drive.plays.length - 1] || drive.result !== 'fumble')) {
        fail('Saved game detail continues a drive after a lost fumble.');
      }
      if ((play.call.kind === 'try') !== (play.timing.kind === 'try')) {
        fail('Saved game detail has incoherent try call and timing.');
      }
      if (play.timing.kind !== 'try' && play.timing.outOfBounds && !(
        (play.playType === 'run' && (play.result === 'run' || play.result === 'fumble recovered by offense'))
        || (play.playType === 'pass' && play.result === 'pass')
      )) fail('Saved game detail has incoherent out-of-bounds timing.');

      if (play.timing.kind === 'overtime') {
        if (play.call.kind === 'clock_management') {
          fail('Saved game detail manages an overtime clock.');
        }
        if (!overtimeStarted && previousRegulation
          && previousRegulation.eventAfter !== 'end_of_regulation') {
          fail('Saved game detail enters overtime before regulation ends.');
        }
        overtimeStarted = true;
      } else if (play.timing.kind === 'regulation') {
        if (overtimeStarted) fail('Saved game detail returns to regulation after overtime begins.');
        if (previousRegulation) {
          const expected = previousRegulation.eventAfter === 'end_of_quarter'
            || previousRegulation.eventAfter === 'halftime'
            ? {
                quarter: previousRegulation.end.quarter + 1,
                secondsLeft: 900,
                running: false,
              }
            : previousRegulation.end;
          if (
            play.timing.start.quarter !== expected.quarter
            || play.timing.start.secondsLeft !== expected.secondsLeft
            || play.timing.start.running !== expected.running
          ) fail('Saved game detail has an incoherent timing chain.');
        }
        if (play.timing.chargedTimeoutAfter) {
          const teamId = play.timing.chargedTimeoutAfter === 'offense'
            ? drive.offenseId
            : drive.defenseId;
          const half = play.timing.start.quarter <= 2 ? 1 : 2;
          const key = `${half}:${teamId}`;
          const uses = (timeoutUses.get(key) ?? 0) + 1;
          timeoutUses.set(key, uses);
          if (uses > 3) fail('Saved game detail exceeds charged timeout limits.');
          const terminal = [
            'incomplete pass',
            'interception',
            'fumble',
            'touchdown',
            'made field goal',
            'missed field goal',
            'punt',
            'spike',
          ].includes(play.result)
            || play.startingFP + play.yardsGained < 1
            || (play.down === 4 && play.yardsGained < play.yardsLeft);
          const firstDownStop = play.yardsGained >= play.yardsLeft
            && (play.timing.end.quarter === 2 || play.timing.end.quarter === 4)
            && play.timing.end.secondsLeft <= 120;
          const outOfBoundsStop = play.timing.outOfBounds && (
            (play.timing.end.quarter === 2 && play.timing.end.secondsLeft <= 120)
            || (play.timing.end.quarter === 4 && play.timing.end.secondsLeft <= 300)
          );
          if (terminal || firstDownStop || outOfBoundsStop) {
            fail('Saved game detail charges a timeout after a stopped-clock play.');
          }
        }
        if (play.call.kind === 'clock_management') {
          const validSpike = play.call.action === 'spike'
            && play.playType === 'pass'
            && play.result === 'spike'
            && play.yardsGained === 0
            && play.down <= 3
            && play.timing.start.running
            && play.timing.start.secondsLeft >= 3
            && play.timing.tempo === 'hurry_up';
          const validKneel = play.call.action === 'kneel'
            && play.playType === 'run'
            && play.result === 'kneel'
            && play.yardsGained === -1
            && play.timing.tempo === 'chew_clock';
          if (!validSpike && !validKneel) {
            fail('Saved game detail has invalid clock management.');
          }
        }
        previousRegulation = play.timing;
      } else {
        if (play.call.kind !== 'try' || !tryResultMatchesCall(play.call, play.result)) {
          fail('Saved game detail has an invalid try play.');
        }
        const exactOutcome = play.call.attempt === 'extra_point'
          ? play.playType === 'extra point' && play.yardsGained === 0
          : twoPointSucceeded(play.result)
            ? play.yardsGained === 3
            : play.yardsGained < 3;
        if (play.startingFP !== 97 || play.down !== 1 || play.yardsLeft !== 3
          || !exactOutcome) {
          fail('Saved game detail has an incoherent try situation or result.');
        }
        const followsTouchdown = previousPlayInDrive !== null
          && (previousPlayInDrive.result === 'touchdown' || isDefensiveReturnTouchdown(previousPlayInDrive));
        const shootout = play.timing.context === 'overtime'
          && play.timing.period >= 3
          && previousPlayInDrive === null;
        if (!followsTouchdown && !shootout) {
          fail('Saved game detail has a try without a touchdown or overtime shootout.');
        }
        if (followsTouchdown && previousTiming?.kind === 'regulation') {
          if (play.timing.context !== 'regulation'
            || play.timing.quarter !== previousTiming.end.quarter
            || play.timing.secondsLeft !== previousTiming.end.secondsLeft) {
            fail('Saved game detail has incoherent regulation try timing.');
          }
        }
        if (followsTouchdown && previousTiming?.kind === 'overtime') {
          if (play.timing.context !== 'overtime'
            || play.timing.period !== previousTiming.period) {
            fail('Saved game detail has incoherent overtime try timing.');
          }
        }
        if (play.call.kind !== 'try') fail('Saved game detail has an invalid try call.');
        if (play.call.attempt === 'extra_point'
          && play.timing.context === 'overtime'
          && play.timing.period >= 2) {
          fail('Saved game detail kicks an illegal overtime extra point.');
        }
        if (play.timing.context === 'overtime') overtimeStarted = true;
      }
      previousTiming = play.timing;
      previousPlayInDrive = play;

      const required = requiredParticipantRoles(play);
      for (const role of PARTICIPANT_ROLES) {
        if (required.has(role) !== (play.participants[role] !== null)) {
          fail('Saved game detail has incoherent participant roles.');
        }
      }
      if (!hasCoherentFumbleParticipants(play)) {
        fail('Saved game detail has incoherent fumble participants.');
      }
    }
  }
  const lastDrive = detail.drives[detail.drives.length - 1];
  const terminalReturn = lastDrive.result === 'defensive return touchdown'
    && previousTiming?.kind === 'overtime' ? previousTiming.period : null;
  if ([...overtimePossessions].some(([period, possessions]) => (
    possessions !== 2 && !(possessions === 1 && period === terminalReturn)
  ))) {
    fail('Saved game detail has an unpaired overtime period.');
  }
};

export function assertCurrentGameDetailRecord(
  value: unknown,
): asserts value is GameDetailRecord {
  assertDetailShape(value);
  if (value.drives.length > 0) assertDetailSemantics(value);
}

export function assertCurrentGameDetailRecords(
  value: unknown,
): asserts value is GameDetailRecord[] {
  if (!Array.isArray(value)) fail('Saved game details must be an array.');
  const details = value as unknown[];
  details.forEach(assertCurrentGameDetailRecord);
  const ids = (details as GameDetailRecord[]).map(detail => detail.gameId);
  if (new Set(ids).size !== ids.length) {
    fail('Saved game details contain duplicate game IDs.');
  }
}

const scoreDetail = (detail: GameDetailRecord, game: GameRecord) => {
  let scoreA = 0;
  let scoreB = 0;
  for (const drive of detail.drives) {
    const scoreABefore = scoreA;
    const scoreBBefore = scoreB;
    for (const play of drive.plays) {
      if (play.scoreA !== scoreA || play.scoreB !== scoreB) {
        fail(`Saved game detail ${detail.gameId} has incoherent play scores.`);
      }
      const { points, defense } = scoredOnPlay(drive.result, play);
      const offenseIsA = drive.offenseId === game.teamAId;
      if (offenseIsA !== defense) scoreA += points;
      else scoreB += points;
    }
    if (drive.result === 'safety') {
      if (drive.offenseId === game.teamAId) scoreB += 2;
      else scoreA += 2;
    }
    const offensePoints = drive.offenseId === game.teamAId
      ? scoreA - scoreABefore
      : scoreB - scoreBBefore;
    if (drive.points !== offensePoints) {
      fail(`Saved game detail ${detail.gameId} has incoherent drive points.`);
    }
    if (drive.scoreAAfter !== scoreA || drive.scoreBAfter !== scoreB) {
      fail(`Saved game detail ${detail.gameId} has incoherent drive scores.`);
    }
  }
  if (game.scoreA !== scoreA || game.scoreB !== scoreB) {
    fail(`Saved game detail ${detail.gameId} disagrees with its final game score.`);
  }
};

export const assertGameDetailReferences = ({
  details,
  games,
  currentPlayers,
  historicalPlayers = [],
  playerSeasons = [],
}: {
  details: unknown;
  games: GameRecord[];
  currentPlayers: PlayerRecord[];
  historicalPlayers?: HistoricalPlayerRecord[];
  playerSeasons?: PlayerSeasonStats[];
}) => {
  assertCurrentGameDetailRecords(details);
  const gamesById = new Map(games.map(game => [game.id, game]));
  const currentById = new Map(currentPlayers.map(player => [player.id, player]));
  const historicalById = new Map(historicalPlayers.map(player => [player.id, player]));
  const identityIds = new Set([...currentById.keys(), ...historicalById.keys()]);
  const seasonsByYearPlayer = new Map(
    playerSeasons.map(season => [`${season.year}:${season.playerId}`, season]),
  );

  for (const detail of details) {
    const game = gamesById.get(detail.gameId);
    if (!game || game.winnerId === null || game.year !== detail.year) {
      fail(`Saved game detail ${detail.gameId} has no matching completed game.`);
    }
    const teamIds = new Set([game.teamAId, game.teamBId]);
    for (const drive of detail.drives) {
      if (!teamIds.has(drive.offenseId) || !teamIds.has(drive.defenseId)) {
        fail(`Saved game detail ${detail.gameId} has an invalid team reference.`);
      }
      for (const play of drive.plays) {
        for (const role of PARTICIPANT_ROLES) {
          const playerId = play.participants[role];
          if (playerId === null) continue;
          if (!identityIds.has(playerId)) {
            fail(`Saved game detail ${detail.gameId} has a dangling participant identity.`);
          }
          const season = seasonsByYearPlayer.get(`${detail.year}:${playerId}`);
          const current = currentById.get(playerId);
          const historical = historicalById.get(playerId);
          const teamId = season?.teamId ?? current?.teamId;
          const position = season?.position ?? current?.pos ?? historical?.pos;
          const starter = season?.starter ?? current?.starter;
          const rule = participantRuleForPlay(play, role);
          const reversed = isDefensiveReturnTry(drive.result, play.call);
          const expectedTeamId = (rule.side === 'offense') !== reversed
            ? drive.offenseId : drive.defenseId;
          if (teamId !== expectedTeamId || starter !== true || !position
            || !rule.positions.includes(position)) {
            fail(`Saved game detail ${detail.gameId} has an invalid participant role.`);
          }
        }
      }
    }
    for (const log of detail.playerStats) {
      const season = seasonsByYearPlayer.get(`${detail.year}:${log.playerId}`);
      const current = currentById.get(log.playerId);
      if (!identityIds.has(log.playerId)
        || !teamIds.has(season?.teamId ?? current?.teamId ?? -1)) {
        fail(`Saved game detail ${detail.gameId} has an invalid player-game identity.`);
      }
    }
    if (detail.drives.length > 0) scoreDetail(detail, game);
  }
};
