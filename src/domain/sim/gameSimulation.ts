import type {
  GameSimulation,
  InteractiveStepInstruction,
  SimContext,
  SimDrive,
  SimGame,
  StartersCache,
} from '../../types/sim';
import { SECONDS_PER_QUARTER } from './clock';
import { AUTO_STEP_INSTRUCTION } from './clockManagement';
import { startInteractiveDrive, startKickoffDrive, startOvertimeShootoutDrive, stepInteractiveDrive } from './drive';
import { isDefensiveReturnTouchdown } from './returns';

const OT_START_YARD_LINE = 75;

const isTeamAOpeningOffense = (game: SimGame) => {
  if (game.neutralSite) return true;
  if (game.awayTeam) return game.awayTeam.id === game.teamA.id;
  if (game.homeTeam) return game.homeTeam.id !== game.teamA.id;
  return true;
};

const createPossession = (
  game: SimGame,
  starters: StartersCache,
  offenseIsTeamA: boolean,
  overtimePossession: SimContext['overtimePossession'],
): SimContext => ({
  game,
  starters,
  offense: offenseIsTeamA ? game.teamA : game.teamB,
  defense: offenseIsTeamA ? game.teamB : game.teamA,
  overtimePossession,
});

export const startGameSimulation = (game: SimGame, starters: StartersCache): GameSimulation => {
  game.scoreA = 0;
  game.scoreB = 0;
  game.overtime = 0;
  game.quarter = 1;
  game.clockSecondsLeft = SECONDS_PER_QUARTER;
  game.clockRunning = false;
  game.timeoutsRemainingA = 3;
  game.timeoutsRemainingB = 3;
  game.winner = null;
  game.resultA = null;
  game.resultB = null;

  const openingIsTeamA = isTeamAOpeningOffense(game);
  const possession = createPossession(game, starters, openingIsTeamA, null);
  return {
    openingIsTeamA,
    possession,
    driveState: startKickoffDrive(possession, 0),
  };
};

const startOvertimePossession = (
  simulation: GameSimulation,
  overtimePossession: 0 | 1,
  driveNum: number,
) => {
  const { game, starters } = simulation.possession;
  if (overtimePossession === 0) game.overtime += 1;
  const possession = createPossession(game, starters, overtimePossession === 0, overtimePossession);
  simulation.possession = possession;
  simulation.driveState = game.overtime >= 3
    ? startOvertimeShootoutDrive(possession, driveNum)
    : startInteractiveDrive(possession, OT_START_YARD_LINE, driveNum);
};

const finishGame = (game: SimGame) => {
  const teamAWon = game.scoreA > game.scoreB;
  game.winner = teamAWon ? game.teamA : game.teamB;
  game.resultA = teamAWon ? 'W' : 'L';
  game.resultB = teamAWon ? 'L' : 'W';
};

const advancePossession = (simulation: GameSimulation, nextFieldPosition: number | null) => {
  const { game, offense, starters, overtimePossession } = simulation.possession;
  const nextDriveNum = simulation.driveState.drive.driveNum + 1;

  if (overtimePossession !== null && simulation.driveState.drive.result === 'defensive return touchdown') {
    finishGame(game);
    return;
  }

  if (overtimePossession === 0) {
    startOvertimePossession(simulation, 1, nextDriveNum);
    return;
  }

  const regulationEnded = game.quarter === 4 && game.clockSecondsLeft === 0;
  if (overtimePossession === 1 || regulationEnded) {
    if (game.scoreA === game.scoreB) {
      // Keep the regulation-to-overtime ID gap because play IDs seed timing and matchups.
      const overtimeDriveNum = overtimePossession === null ? nextDriveNum + 1 : nextDriveNum;
      startOvertimePossession(simulation, 0, overtimeDriveNum);
    } else {
      finishGame(game);
    }
    return;
  }

  const halftime = game.quarter === 3 && game.clockSecondsLeft === SECONDS_PER_QUARTER;
  const afterSafety = !halftime && simulation.driveState.drive.result === 'safety';
  const offenseIsTeamA = halftime ? !simulation.openingIsTeamA : offense.id !== game.teamA.id;
  const possession = createPossession(game, starters, offenseIsTeamA, null);
  simulation.possession = possession;
  simulation.driveState = halftime || nextFieldPosition === null
    ? startKickoffDrive(possession, nextDriveNum, afterSafety)
    : startInteractiveDrive(possession, nextFieldPosition, nextDriveNum);
};

export const stepGameSimulation = (
  simulation: GameSimulation,
  instruction: InteractiveStepInstruction,
) => {
  if (simulation.possession.game.winner) {
    throw new Error('The game simulation is already complete.');
  }

  const result = stepInteractiveDrive(simulation.possession, simulation.driveState, instruction);
  simulation.driveState = result.state;
  if (result.driveComplete) {
    advancePossession(simulation, result.nextFieldPosition);
  } else if (isDefensiveReturnTouchdown(result.play)) {
    const { game, starters, defense } = simulation.possession;
    simulation.possession = createPossession(game, starters, defense.id === game.teamA.id, null);
  }
  return result;
};

export const advanceSimulationDrive = (
  simulation: GameSimulation,
  instructionForPlay: (firstPlay: boolean) => InteractiveStepInstruction = () => AUTO_STEP_INSTRUCTION,
): SimDrive => {
  const plays: SimDrive['plays'] = [];
  while (true) {
    const result = stepGameSimulation(simulation, instructionForPlay(plays.length === 0));
    plays.push(result.play);
    if (result.driveComplete) {
      return {
        record: result.state.drive,
        plays,
        nextFieldPosition: result.nextFieldPosition,
      };
    }
  }
};
