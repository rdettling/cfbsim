import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { buildTestPlayTiming } from '../../test/fixtures';
import type { Drive, SimMatchup } from '../../types/game';
import DriveSummary, { CLOCK_EVENT_LABELS, formatPlayTiming } from './DriveSummary';

const liveMatchup: SimMatchup = {
  homeTeam: { id: 1, name: 'Oklahoma', ranking: 0, record: '0-0' },
  awayTeam: { id: 2, name: 'Alabama', ranking: 0, record: '0-0' },
  neutralSite: false,
  homeScore: 21,
  awayScore: 14,
  awayIsTeamA: false,
  isAwayOnOffense: false,
  currentDriveNum: 2,
  quarter: 3,
  clockSecondsLeft: 600,
  inOvertime: false,
  overtimeCount: 0,
  awayTimeoutsRemaining: 3,
  homeTimeoutsRemaining: 3,
};

const scoringDrive: Drive = {
  driveNum: 0,
  offenseId: 1,
  offense: 'Oklahoma',
  defense: 'Alabama',
  startingFP: 25,
  result: 'touchdown',
  points: 7,
  plays: [],
  scoreAAfter: 7,
  scoreBAfter: 0,
};

describe('drive scores', () => {
  it('keeps the last listed scoring drive at its recorded score when the active drive is absent', () => {
    const markup = renderToStaticMarkup(
      <DriveSummary drives={[scoringDrive]} variant="modal" matchup={liveMatchup} />,
    );

    expect(markup).toContain('>0-7<');
    expect(markup).not.toContain('>14-21<');
  });

  it('uses the live score for the active drive while preserving earlier scores', () => {
    const activeDrive = { ...scoringDrive, driveNum: 2, result: '', points: 0 };
    const markup = renderToStaticMarkup(
      <DriveSummary drives={[scoringDrive, activeDrive]} variant="modal" matchup={liveMatchup} />,
    );

    expect(markup).toContain('>0-7<');
    expect(markup).toContain('>14-21<');
  });

  it('shows the upcoming drive and kickoff time before a play is recorded', () => {
    const activeDrive = { ...scoringDrive, driveNum: 2, result: '', points: 0 };
    const markup = renderToStaticMarkup(
      <DriveSummary drives={[activeDrive]} variant="modal" matchup={liveMatchup} kickoffPending />,
    );

    expect(markup).toContain('>Kickoff pending<');
    expect(markup).toContain('>Q3 10:00<');
    expect(markup).not.toContain('Expand drive 3');
  });
});

describe('drive timing presentation', () => {
  it('formats regulation and overtime timing without inference', () => {
    expect(formatPlayTiming(buildTestPlayTiming())).toBe('Q1 15:00');
    expect(formatPlayTiming({ kind: 'overtime', period: 3, outOfBounds: false })).toBe('OT 3');
    expect(formatPlayTiming({
      kind: 'try',
      context: 'regulation',
      quarter: 4,
      secondsLeft: 12,
    })).toBe('Q4 0:12');
    expect(formatPlayTiming({ kind: 'try', context: 'overtime', period: 3 })).toBe('OT 3');
  });

  it('provides a compact label for every persisted clock event', () => {
    expect(CLOCK_EVENT_LABELS).toEqual({
      two_minute_timeout: 'Two-Minute Timeout',
      end_of_quarter: 'End of Quarter',
      halftime: 'Halftime',
      end_of_regulation: 'End of Regulation',
    });
  });
});
