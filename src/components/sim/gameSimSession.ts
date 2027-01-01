import {
  advanceSimulationDrive,
  startGameSimulation,
  stepGameSimulation,
} from '../../domain/sim/gameSimulation';
import type {
  ClockTempo,
  DriveRecord,
  GameRecord,
  PlayerRecord,
  PlayRecord,
} from '../../types/db';
import type { Team } from '../../types/domain';
import type { LiveScoringPlay } from '../../types/game';
import type { LeagueState } from '../../types/league';
import type { GameSimulation, SimGame, StartersCache } from '../../types/sim';
import { buildGameSimStepInstruction } from './gameSimDecision';
import type { SimulationDecision } from './gameSimTypes';

type GameSimSessionInput = {
  league: LeagueState;
  record: GameRecord;
  teamsById: Map<number, Team>;
  starters: StartersCache;
  playersById: Map<number, PlayerRecord>;
  simGame: SimGame;
  preRecordA: string;
  preRecordB: string;
  isUserGame: boolean;
};

export type GameSimSession = {
  simulation: GameSimulation;
  context: Pick<GameSimSessionInput, 'league' | 'record' | 'teamsById' | 'playersById' | 'preRecordA' | 'preRecordB'> & {
    userTeamId: number | null;
  };
  driveRecords: DriveRecord[];
  playRecords: PlayRecord[];
};

export type GameSimSessionAdvanceResult = {
  plays: PlayRecord[];
  drive: DriveRecord;
  driveComplete: boolean;
  gameComplete: boolean;
  scoringPlay: LiveScoringPlay | null;
};

type GameSimSessionAdvanceInput = {
  scope: 'play' | 'drive';
  decision: SimulationDecision;
  selectedTempo: ClockTempo | 'auto';
  timeoutAfterPlay: boolean;
};

export const createGameSimSession = ({
  simGame,
  starters,
  isUserGame,
  ...context
}: GameSimSessionInput): GameSimSession => ({
  simulation: startGameSimulation(simGame, starters),
  context: {
    ...context,
    userTeamId: isUserGame
      ? context.league.teams.find(team => team.name === context.league.info.team)?.id ?? null
      : null,
  },
  driveRecords: [],
  playRecords: [],
});

const getScoringPlay = (play: PlayRecord, simulation: GameSimulation): LiveScoringPlay | null => {
  // Each play records the score before the snap, including returns and tries.
  const { scoreA, scoreB, teamA, teamB } = simulation.possession.game;
  const teamAScored = scoreA > play.scoreA;
  const points = teamAScored ? scoreA - play.scoreA : scoreB - play.scoreB;
  if (points === 0) return null;

  const label = play.call.kind === 'try'
    ? play.call.attempt === 'extra_point' ? 'Extra point' : 'Two-point conversion'
    : points === 3 ? 'Field goal'
      : points === 2 ? 'Safety'
        : 'Touchdown';
  return {
    id: play.id,
    teamName: teamAScored ? teamA.name : teamB.name,
    label,
    points,
    endZone: teamAScored === simulation.openingIsTeamA ? 'right' : 'left',
  };
};

export const advanceGameSimSession = (
  { simulation, context, driveRecords, playRecords }: GameSimSession,
  { scope, decision, selectedTempo, timeoutAfterPlay }: GameSimSessionAdvanceInput,
): GameSimSessionAdvanceResult => {
  const instructionForPlay = (call: SimulationDecision, useArmedTimeout: boolean) =>
    buildGameSimStepInstruction({
      call,
      drivePhase: simulation.driveState.phase,
      userTeamId: context.userTeamId,
      offenseId: simulation.possession.offense.id,
      defenseId: simulation.possession.defense.id,
      selectedTempo,
      timeoutAfterPlay,
      useArmedTimeout,
    });

  if (scope === 'play') {
    const result = stepGameSimulation(simulation, instructionForPlay(decision, true));
    const drive = result.state.drive;
    playRecords.push(result.play);
    if (result.driveComplete) driveRecords.push(drive);
    return {
      plays: [result.play],
      drive,
      driveComplete: result.driveComplete,
      gameComplete: simulation.possession.game.winner !== null,
      scoringPlay: getScoringPlay(result.play, simulation),
    };
  }

  const { record, plays } = advanceSimulationDrive(
    simulation,
    firstPlay => instructionForPlay('auto', firstPlay),
  );
  playRecords.push(...plays);
  driveRecords.push(record);
  return {
    plays,
    drive: record,
    driveComplete: true,
    gameComplete: simulation.possession.game.winner !== null,
    scoringPlay: null,
  };
};
