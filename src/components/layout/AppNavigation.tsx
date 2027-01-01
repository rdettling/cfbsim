import { Alert, Box, Snackbar } from '@mui/material';
import { useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import GameSelectionModal from '../sim/GameSelectionModal';
import GameSimModal from '../sim/GameSimModal';
import type { GameSimCloseOutcome } from '../sim/GameSimModal';
import LoadingDialog from '../sim/LoadingDialog';
import {
  getOffseasonStageAccess,
  getStageDefinition,
  getStageRoute,
  type OffseasonFlowTarget,
} from '../../constants/stages';
import { ROUTES } from '../../constants/routes';
import type { OffseasonStage, PreseasonStage } from '../../types/domain';
import { changePreseasonStep } from '../../domain/league/commands/changePreseasonStep';
import { advanceOffseasonToStage } from '../../domain/league/commands/offseasonFlow';
import { initializeSeason } from '../../domain/league/commands/season';
import { loadCurrentStageRoute } from '../../domain/league/loaders/currentStageRoute';
import { advanceWeeks } from '../../domain/sim/orchestrator';
import DesktopNavigation from './DesktopNavigation';
import MobileNavigation from './MobileNavigation';
import {
  buildNavigationModel,
  getTeamContextName,
  getUserTeamName,
  normalizePath,
  type AppNavigationData,
  type OffseasonAdvanceContext,
} from './navigation';
import { buildLeagueCalendarModel } from './leagueCalendar';
import { LiveSimContext } from './LiveSimButton';

export interface AppNavigationProps {
  data: AppNavigationData;
  offseasonAdvanceContext?: OffseasonAdvanceContext;
  children: ReactNode;
}

const AppNavigation = ({
  data,
  offseasonAdvanceContext,
  children,
}: AppNavigationProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [gameSelectionOpen, setGameSelectionOpen] = useState(false);
  const [selectedGameId, setSelectedGameId] = useState<number | null>(null);
  const [advancingTarget, setAdvancingTarget] = useState<string | null>(null);
  const [advanceError, setAdvanceError] = useState<string | null>(null);
  const navigationActionLock = useRef(false);

  const userTeamName = getUserTeamName(data);
  const teamContextName = getTeamContextName(data, location.pathname);
  const model = useMemo(
    () => buildNavigationModel(data, teamContextName),
    [
      data.team,
      data.info.lastWeek,
      data.info.team,
      data.conferences,
      data.playoffTeams,
      teamContextName,
    ],
  );
  const calendar = useMemo(
    () => buildLeagueCalendarModel(data),
    [data.info.currentWeek, data.info.currentYear, data.info.lastWeek, data.info.stage],
  );
  const currentPath = normalizePath(location.pathname);
  const teamAccent = data.team.colorPrimary || 'primary.main';
  const navigationBusy = Boolean(advancingTarget) || gameSelectionOpen || selectedGameId !== null;

  const handleOpenLiveSim = (gameId?: number) => {
    if (navigationActionLock.current) return;
    navigationActionLock.current = true;
    if (gameId === undefined) setGameSelectionOpen(true);
    else setSelectedGameId(gameId);
  };

  const handleGameSelectionClose = () => {
    setGameSelectionOpen(false);
    navigationActionLock.current = false;
  };

  const handleGameSelect = (gameId: number) => {
    setGameSelectionOpen(false);
    setSelectedGameId(gameId);
  };

  const handleLiveSimClose = (outcome: GameSimCloseOutcome) => {
    setSelectedGameId(null);
    navigationActionLock.current = false;
    if (outcome === 'completed') {
      window.dispatchEvent(new Event('pageDataRefresh'));
    }
  };

  const runStageAction = async (action: () => Promise<{ route: string }>, progressLabel: string) => {
    if (data.advanceDisabled || navigationActionLock.current) return;
    navigationActionLock.current = true;
    setAdvancingTarget(progressLabel);
    setAdvanceError(null);
    try {
      const result = await action();
      navigate(result.route);
    } catch (error) {
      try {
        navigate(await loadCurrentStageRoute());
        window.dispatchEvent(new Event('pageDataRefresh'));
      } catch {
        // Preserve the original command failure when recovery cannot reload.
      }
      setAdvanceError(
        error instanceof Error
          ? error.message
          : 'The stage could not be changed. Try again.',
      );
    } finally {
      navigationActionLock.current = false;
      setAdvancingTarget(null);
    }
  };

  const handleAdvanceOffseasonTo = (target: OffseasonFlowTarget) => runStageAction(
    () => advanceOffseasonToStage(target, {
      recruitingAllocations: offseasonAdvanceContext?.recruitingAllocations,
    }),
    target === 'set_starters' ? 'Preparing the next preseason' : `Simulating to ${getStageDefinition(target).label}`,
  );

  const handleSelectPreseasonStep = (stage: PreseasonStage) => {
    if (calendar.kind !== 'preseason') return;
    if (stage === calendar.currentStage) {
      navigate(getStageRoute(stage));
      return;
    }
    void runStageAction(
      () => changePreseasonStep(calendar.currentStage, calendar.year),
      `Opening ${getStageDefinition(stage).label}`,
    );
  };

  const handleStartSeason = () => {
    if (calendar.kind !== 'preseason') return;
    void runStageAction(() => initializeSeason(calendar.year), `Starting the ${calendar.year} season`);
  };

  const handleAdvanceToWeek = async (targetWeek: number) => {
    if (data.advanceDisabled || navigationActionLock.current || calendar.kind !== 'season') {
      return;
    }
    navigationActionLock.current = true;
    const finishingSeason = targetWeek > calendar.lastWeek;
    setAdvancingTarget(finishingSeason ? 'Finishing the season' : `Simulating to Week ${targetWeek}`);
    setAdvanceError(null);
    try {
      await advanceWeeks(targetWeek);
    } catch (error) {
      setAdvanceError(
        error instanceof Error
          ? error.message
          : 'The season could not be advanced. Try again.',
      );
    } finally {
      window.dispatchEvent(new Event('pageDataRefresh'));
      navigationActionLock.current = false;
      setAdvancingTarget(null);
    }
  };

  const handleSelectOffseasonStage = (stage: OffseasonStage) => {
    if (calendar.kind !== 'offseason' || navigationActionLock.current) return;
    const access = getOffseasonStageAccess(calendar.currentStage, stage);
    if (access === 'current' || access === 'review') {
      navigate(getStageRoute(stage));
    } else if (access === 'future' && stage !== 'summary') {
      void handleAdvanceOffseasonTo(stage);
    }
  };

  return (
    <>
      <Box
        component="header"
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: theme => theme.zIndex.appBar,
          flexShrink: 0,
          borderTop: '3px solid',
          borderTopColor: teamAccent,
        }}
      >
        <DesktopNavigation
          teamName={userTeamName}
          model={model}
          currentPath={currentPath}
          calendar={calendar}
          onLiveSim={() => handleOpenLiveSim()}
          advancing={navigationBusy}
          advanceDisabled={data.advanceDisabled ?? false}
          onSelectOffseasonStage={handleSelectOffseasonStage}
          onEnterPreseason={() => void handleAdvanceOffseasonTo('set_starters')}
          onSelectPreseasonStep={handleSelectPreseasonStep}
          onStartSeason={handleStartSeason}
          onAdvanceToWeek={(targetWeek) => void handleAdvanceToWeek(targetWeek)}
          onOpenSummary={() => navigate(ROUTES.SEASON_SUMMARY)}
        />
        <MobileNavigation
          teamName={userTeamName}
          model={model}
          currentPath={currentPath}
          calendar={calendar}
          onLiveSim={() => handleOpenLiveSim()}
          advancing={navigationBusy}
          advanceDisabled={data.advanceDisabled ?? false}
          onSelectOffseasonStage={handleSelectOffseasonStage}
          onEnterPreseason={() => void handleAdvanceOffseasonTo('set_starters')}
          onSelectPreseasonStep={handleSelectPreseasonStep}
          onStartSeason={handleStartSeason}
          onAdvanceToWeek={(targetWeek) => void handleAdvanceToWeek(targetWeek)}
          onOpenSummary={() => navigate(ROUTES.SEASON_SUMMARY)}
        />
      </Box>

      <LiveSimContext.Provider value={{ open: handleOpenLiveSim, busy: navigationBusy }}>
        {children}
      </LiveSimContext.Provider>

      <GameSelectionModal
        open={gameSelectionOpen}
        onClose={handleGameSelectionClose}
        onGameSelect={handleGameSelect}
      />
      <GameSimModal
        open={selectedGameId !== null}
        onClose={handleLiveSimClose}
        gameId={selectedGameId}
      />
      <LoadingDialog
        open={Boolean(advancingTarget)}
        message={advancingTarget ?? 'Loading stage'}
      />
      <Snackbar
        open={Boolean(advanceError)}
        autoHideDuration={8000}
        onClose={() => setAdvanceError(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          severity="error"
          variant="filled"
          onClose={() => setAdvanceError(null)}
        >
          {advanceError}
        </Alert>
      </Snackbar>
    </>
  );
};

export default AppNavigation;
