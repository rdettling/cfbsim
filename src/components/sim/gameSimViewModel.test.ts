import { describe, expect, it } from 'vitest';
import {
  buildTestPlayCall,
  buildTestPlayParticipants,
  buildTestPlayTiming,
  buildTestTeam,
} from '../../test/fixtures';
import type { Drive } from '../../types/game';
import type { InteractiveDriveState, SimGame } from '../../types/sim';
import { buildGameSimViewModel } from './gameSimViewModel';

const teamA = buildTestTeam({ id: 1, name: 'Alpha', abbreviation: 'ALP' });
const teamB = buildTestTeam({ id: 2, name: 'Beta', abbreviation: 'BET' });

const buildGame = (overrides: Partial<SimGame> = {}) => ({
  id: 7,
  teamA,
  teamB,
  scoreA: 21,
  scoreB: 14,
  overtime: 0,
  quarter: 4,
  clockSecondsLeft: 20,
  clockRunning: true,
  timeoutsRemainingA: 2,
  timeoutsRemainingB: 1,
  ...overrides,
}) as SimGame;

const recordedDrive: Drive = {
  driveNum: 0,
  offenseId: teamA.id,
  offense: teamA.name,
  defense: teamB.name,
  startingFP: 25,
  result: 'Punt',
  points: 0,
  plays: [{
    id: 99,
    driveId: 7000,
    down: 1,
    yardsLeft: 10,
    startingFP: 25,
    playType: 'run',
    yardsGained: 7,
    text: 'Seven-yard run',
    header: '1st and 10 at ALP 25',
    result: 'gain',
    scoreA: 21,
    scoreB: 14,
    call: buildTestPlayCall(),
    participants: buildTestPlayParticipants(),
    timing: buildTestPlayTiming(),
  }],
};

const driveState = (
  overrides: Partial<InteractiveDriveState> = {},
): InteractiveDriveState => ({
  drive: {
    id: 7000,
    gameId: 7,
    driveNum: 0,
    offenseId: teamA.id,
    defenseId: teamB.id,
    startingFP: 25,
    result: '',
    points: 0,
    scoreAAfter: 21,
    scoreBAfter: 14,
  },
  phase: 'scrimmage',
  tryOrigin: null,
  tryTiming: null,
  automaticOffenseIntent: 'standard',
  fieldPosition: 42,
  down: 2,
  yardsLeft: 6,
  playCount: 1,
  ...overrides,
});

const buildSimulation = (game = buildGame(), state = driveState()) => ({
  openingIsTeamA: true,
  driveState: state,
  possession: {
    game,
    offense: teamA,
    defense: teamB,
    starters: { byTeamPos: new Map(), byId: new Map() },
    overtimePossession: game.overtime > 0 ? 0 as const : null,
  },
});

const input = (
  overrides: Partial<Parameters<typeof buildGameSimViewModel>[0]> = {},
): Parameters<typeof buildGameSimViewModel>[0] => ({
  phase: 'ready',
  lastDrive: null,
  context: {
    simulation: buildSimulation(),
    userTeamId: teamA.id,
  },
  ...overrides,
});

describe('game simulation view model', () => {
  it('builds active-play, possession, field, and management state', () => {
    const view = buildGameSimViewModel(input());

    expect(view.situation).toEqual({
      down: 2,
      yardsLeft: 6,
      fieldPosition: 42,
      label: '2nd & 6 at ALP 42',
      driveNum: 0,
      previousPlay: null,
      lastPlayText: '',
    });
    expect(view.isTeamAOnOffense).toBe(true);
    expect(view.userSide).toBe('offense');
    expect(view.canUseTimeout).toBe(true);
    expect(view.canShowSpike).toBe(true);
    expect(view.canShowKneel).toBe(true);
  });

  it.each([[64, 'BET 36'], [50, '50']] as const)('formats the field position %i as %s', (fieldPosition, location) => {
    const context = {
      simulation: buildSimulation(buildGame(), driveState({ fieldPosition })),
      userTeamId: teamA.id,
    };

    expect(buildGameSimViewModel(input({ context })).situation.label).toBe(`2nd & 6 at ${location}`);
  });

  it('projects the latest play only when it explains the current spot in the active drive', () => {
    const context = {
      simulation: buildSimulation(buildGame(), driveState({ fieldPosition: 32 })),
      userTeamId: teamA.id,
    };
    const finishedDrive = {
      ...recordedDrive,
      plays: recordedDrive.plays.map(play => ({ ...play, driveId: 6999 })),
    };

    expect(buildGameSimViewModel(input({ context, lastDrive: recordedDrive })).situation.previousPlay)
      .toMatchObject({ id: 99, startingFP: 25, yardsGained: 7 });
    expect(buildGameSimViewModel(input({ context, lastDrive: finishedDrive })).situation.previousPlay).toBeNull();
    expect(buildGameSimViewModel(input({ lastDrive: recordedDrive })).situation.previousPlay).toBeNull();
  });

  it('uses the saved drive and its last play for a completed replay', () => {
    const view = buildGameSimViewModel(input({
      phase: 'complete',
      context: null,
      lastDrive: { ...recordedDrive, driveNum: 12 },
    }));

    expect(view.situation).toEqual({
      down: 1,
      yardsLeft: 10,
      fieldPosition: 25,
      label: '1st and 10 at ALP 25',
      driveNum: 12,
      previousPlay: null,
      lastPlayText: 'Seven-yard run',
    });
  });

  it('derives defensive management without offensive clock actions', () => {
    const view = buildGameSimViewModel(input({
      context: {
        simulation: buildSimulation(),
        userTeamId: teamB.id,
      },
    }));

    expect(view.userSide).toBe('defense');
    expect(view.canUseTimeout).toBe(true);
    expect(view.canShowSpike).toBe(false);
    expect(view.canShowKneel).toBe(false);
  });

  it('shows a pending kickoff only before the drive records its first play', () => {
    const buildKickoffView = (playCount: number) => buildGameSimViewModel(input({
      context: {
        simulation: buildSimulation(buildGame(), driveState({ phase: 'kickoff', playCount })),
        userTeamId: teamA.id,
      },
    }));

    const before = buildKickoffView(0);
    expect(before.kickoffPending).toBe(true);
    expect(before.situation.label).toBe('Kickoff');

    // A kickoff can end the game and leave the final drive in the kickoff phase.
    expect(buildKickoffView(1).kickoffPending).toBe(false);
  });

  it('disables management during overtime tries and reports busy phases', () => {
    const view = buildGameSimViewModel(input({
      phase: 'finalizing',
      context: {
        simulation: buildSimulation(buildGame({ overtime: 3 }), driveState({
          phase: 'try',
          tryOrigin: 'overtime_shootout',
          fieldPosition: 97,
        })),
        userTeamId: teamA.id,
      },
    }));

    expect(view.situation.label).toBe('Try');
    expect(view.userSide).toBeNull();
    expect(view.canUseTimeout).toBe(false);
    expect(view.canShowSpike).toBe(false);
    expect(view.canShowKneel).toBe(false);
    expect(view.isBusy).toBe(true);
    expect(view.inOvertime).toBe(true);
    expect(view.overtimeCount).toBe(3);
  });
});
