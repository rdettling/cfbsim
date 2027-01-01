import { useRef, useState } from 'react';
import { buildGameData } from '../../domain/sim/engine';
import {
  finalizeGameSimulation,
  prepareInteractiveLiveGame,
} from '../../domain/sim/orchestrator';
import { buildDriveUi, mapPlayRecord } from '../../domain/sim/ui';
import { buildWinProbabilityTimeline } from '../../domain/sim/winProbabilityTimeline';
import type { ClockTempo } from '../../types/db';
import type { Drive, GameData, LiveScoringPlay } from '../../types/game';
import { resolveGameSimDecisionPrompt } from './gameSimDecision';
import {
  advanceGameSimSession,
  createGameSimSession,
  type GameSimSession,
  type GameSimSessionAdvanceResult,
} from './gameSimSession';
import type {
  SimulationAdvanceScope,
  SimulationDecision,
  SimulationDecisionPrompt,
  SimulationError,
  SimulationPhase,
} from './gameSimTypes';
import { buildGameSimViewModel } from './gameSimViewModel';
import { currentWinProbabilitySnap } from './liveWinProbability';

const messageFromError = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

export const useGameSim = ({ gameId }: { gameId: number | null }) => {
  const [phase, setPhase] = useState<SimulationPhase>('idle');
  const [error, setError] = useState<SimulationError | null>(null);
  const [drives, setDrives] = useState<Drive[]>([]);
  const [scoringPlay, setScoringPlay] = useState<LiveScoringPlay | null>(null);
  const [gameData, setGameData] = useState<GameData | null>(null);
  const [pregameWinProbabilityA, setPregameWinProbabilityA] = useState<number | null>(null);
  const [decisionPrompt, setDecisionPrompt] =
    useState<SimulationDecisionPrompt | null>(null);
  const [coachingEnabled, setCoachingEnabled] = useState(false);
  const [selectedTempo, setSelectedTempo] =
    useState<ClockTempo | 'auto'>('auto');
  const [timeoutAfterPlay, setTimeoutAfterPlay] = useState(false);

  const phaseRef = useRef<SimulationPhase>('idle');
  const actionLockedRef = useRef(false);
  const sessionTokenRef = useRef(0);
  const sessionRef = useRef<GameSimSession | null>(null);
  const selectedTempoRef = useRef<ClockTempo | 'auto'>('auto');
  const timeoutAfterPlayRef = useRef(false);

  const selectTempo = (tempo: ClockTempo | 'auto') => {
    selectedTempoRef.current = tempo;
    setSelectedTempo(tempo);
  };

  const armTimeoutAfterPlay = (armed: boolean) => {
    timeoutAfterPlayRef.current = armed;
    setTimeoutAfterPlay(armed);
  };

  const updatePhase = (nextPhase: SimulationPhase) => {
    phaseRef.current = nextPhase;
    setPhase(nextPhase);
  };

  const getCurrentPhase = (): SimulationPhase => phaseRef.current;

  const clearSession = () => {
    sessionRef.current = null;
    actionLockedRef.current = false;
    setDrives([]);
    setScoringPlay(null);
    setGameData(null);
    setPregameWinProbabilityA(null);
    setDecisionPrompt(null);
    setCoachingEnabled(false);
    selectTempo('auto');
    armTimeoutAfterPlay(false);
    setError(null);
  };

  const reset = () => {
    sessionTokenRef.current += 1;
    clearSession();
    updatePhase('idle');
  };

  const updateDecisionPrompt = () => {
    const session = sessionRef.current;
    if (!session) {
      setDecisionPrompt(null);
      return;
    }
    const { context, simulation } = session;
    setDecisionPrompt(
      resolveGameSimDecisionPrompt({
        driveState: simulation.driveState,
        userTeamId: context.userTeamId,
        possession: simulation.possession,
      }),
    );
  };

  const finishGame = async () => {
    const session = sessionRef.current;
    if (!session) throw new Error('Simulation context is unavailable.');
    const { context } = session;

    setDecisionPrompt(null);
    updatePhase('finalizing');

    try {
      const result = await finalizeGameSimulation({
        league: context.league,
        record: context.record,
        simGame: session.simulation.possession.game,
        driveRecords: session.driveRecords,
        playRecords: session.playRecords,
        starters: session.simulation.possession.starters,
        playersById: context.playersById,
        preRecordA: context.preRecordA,
        preRecordB: context.preRecordB,
      });
      setGameData(result.game);
      setDrives(result.drives);
      updatePhase('complete');
    } catch (finalizationError) {
      setError({
        kind: 'finalization',
        message: messageFromError(
          finalizationError,
          'The completed game could not be saved.',
        ),
      });
      updatePhase('error');
    }
  };

  const applyAdvanceResult = async (
    result: GameSimSessionAdvanceResult,
  ) => {
    const session = sessionRef.current;
    if (!session) throw new Error('Simulation context is unavailable.');
    const { context } = session;

    const { scoreA, scoreB } = session.simulation.possession.game;
    setScoringPlay(result.scoringPlay);
    const drive = { ...result.drive };
    const mappedPlays = result.plays.map(mapPlayRecord);
    setGameData(previous =>
      previous
        ? {
            ...previous,
            scoreA,
            scoreB,
          }
        : previous,
    );
    setDrives(previous => {
      const lastDrive = previous[previous.length - 1];
      if (lastDrive?.driveNum === drive.driveNum) {
        const updatedDrive = buildDriveUi(drive, context.teamsById, [...lastDrive.plays, ...mappedPlays]);
        return [...previous.slice(0, -1), updatedDrive];
      }
      return [...previous, buildDriveUi(drive, context.teamsById, mappedPlays)];
    });
    armTimeoutAfterPlay(false);

    if (result.driveComplete) {
      selectTempo('auto');
    }
    if (result.gameComplete) {
      await finishGame();
      return;
    }
    updateDecisionPrompt();
  };

  const advanceSession = async (
    scope: 'play' | 'drive',
    decision: SimulationDecision,
  ) => {
    const session = sessionRef.current;
    if (!session) throw new Error('Simulation context is unavailable.');
    const result = advanceGameSimSession(session, {
      scope,
      decision,
      selectedTempo: selectedTempoRef.current,
      timeoutAfterPlay: timeoutAfterPlayRef.current,
    });
    await applyAdvanceResult(result);
  };

  const advanceToEnd = async () => {
    for (let drive = 0; drive < 5000; drive += 1) {
      if (phaseRef.current === 'complete' || phaseRef.current === 'error') return;
      await advanceSession('drive', 'auto');
      const nextPhase = getCurrentPhase();
      if (nextPhase === 'complete' || nextPhase === 'error') return;
    }
    throw new Error('The game exceeded the simulation safety limit.');
  };

  const advance = async (
    scope: SimulationAdvanceScope,
    decision: SimulationDecision = 'auto',
  ) => {
    if (actionLockedRef.current || phaseRef.current !== 'ready') return;

    actionLockedRef.current = true;
    setError(null);
    updatePhase('advancing');
    try {
      if (scope === 'play') {
        await advanceSession('play', decision);
      } else if (scope === 'drive') {
        await advanceSession('drive', 'auto');
      } else {
        await advanceToEnd();
      }

      const nextPhase = getCurrentPhase();
      if (nextPhase === 'advancing') {
        updatePhase('ready');
      }
    } catch (simulationError) {
      setDecisionPrompt(null);
      setError({
        kind: 'simulation',
        message: messageFromError(
          simulationError,
          'The game could not be advanced.',
        ),
      });
      updatePhase('error');
    } finally {
      actionLockedRef.current = false;
    }
  };

  const start = async () => {
    if (!gameId || actionLockedRef.current) return;

    const sessionToken = sessionTokenRef.current + 1;
    sessionTokenRef.current = sessionToken;
    clearSession();
    actionLockedRef.current = true;
    updatePhase('preparing');

    try {
      const response = await prepareInteractiveLiveGame(gameId);
      if (sessionToken !== sessionTokenRef.current) return;

      if (response.status === 'complete') {
        setDrives(response.drives);
        setGameData(response.game);
        setPregameWinProbabilityA(response.pregameWinProbabilityA);
        setCoachingEnabled(response.is_user_game);
        updatePhase('complete');
        return;
      }

      sessionRef.current = createGameSimSession({
        league: response.league,
        record: response.record,
        teamsById: response.teamsById,
        starters: response.starters,
        playersById: response.playersById,
        simGame: response.simGame,
        preRecordA: response.preRecordA,
        preRecordB: response.preRecordB,
        isUserGame: response.is_user_game,
      });
      setCoachingEnabled(response.is_user_game);
      setGameData(buildGameData(response.record, response.teamsById));
      setPregameWinProbabilityA(response.record.winProbA);
      updateDecisionPrompt();
      if (phaseRef.current === 'preparing') updatePhase('ready');
    } catch (preparationError) {
      if (sessionToken !== sessionTokenRef.current) return;
      setError({
        kind: 'preparation',
        message: messageFromError(
          preparationError,
          'The game could not be prepared.',
        ),
      });
      updatePhase('error');
    } finally {
      if (sessionToken === sessionTokenRef.current) {
        actionLockedRef.current = false;
      }
    }
  };

  const session = sessionRef.current;
  const simulation = session?.simulation;
  const viewModel = buildGameSimViewModel({
    phase,
    lastDrive: drives[drives.length - 1] ?? null,
    context: session ? {
      simulation: session.simulation,
      userTeamId: session.context.userTeamId,
    } : null,
  });
  const isSimulationComplete = phase === 'complete' || Boolean(simulation?.possession.game.winner);
  const visibleDrives = session && viewModel.kickoffPending
    ? [...drives, buildDriveUi(session.simulation.driveState.drive, session.context.teamsById, [])]
    : drives;
  const winProbability = gameData && pregameWinProbabilityA !== null
    ? buildWinProbabilityTimeline(
        { teamAId: gameData.teamA.id, scoreA: gameData.scoreA, scoreB: gameData.scoreB },
        drives,
        pregameWinProbabilityA,
        simulation ? currentWinProbabilitySnap(simulation) : null,
        isSimulationComplete,
      )
    : [];

  return {
    state: {
      phase,
      error,
      drives: visibleDrives,
      gameData,
      winProbability,
      isSimulationComplete,
      userTeamId: session?.context.userTeamId ?? null,
      isGameComplete: phase === 'complete',
      canClose: !viewModel.isBusy,
      hasProgress: (sessionRef.current?.playRecords.length ?? 0) > 0,
      coachingEnabled,
      decisionPrompt,
      situation: viewModel.situation,
      scoringPlay,
      kickoffPending: viewModel.kickoffPending,
      tryPending: viewModel.tryPending,
      isTeamAOnOffense: viewModel.isTeamAOnOffense,
      openingIsTeamA: simulation?.openingIsTeamA ?? true,
      quarter: viewModel.quarter,
      clockSecondsLeft: viewModel.clockSecondsLeft,
      inOvertime: viewModel.inOvertime,
      overtimeCount: viewModel.overtimeCount,
      timeoutsRemainingA: viewModel.timeoutsRemainingA,
      timeoutsRemainingB: viewModel.timeoutsRemainingB,
      userSide: viewModel.userSide,
      selectedTempo,
      timeoutAfterPlay,
      canUseTimeout: viewModel.canUseTimeout,
      canShowSpike: viewModel.canShowSpike,
      canShowKneel: viewModel.canShowKneel,
    },
    actions: {
      start,
      reset,
      advance,
      setTempo: selectTempo,
      setTimeoutAfterPlay: armTimeoutAfterPlay,
      retryPreparation: start,
    },
  };
};
