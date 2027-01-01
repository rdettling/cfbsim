import CloseIcon from '@mui/icons-material/Close';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DriveSummary from '../game/DriveSummary';
import FootballField from '../game/FootballField';
import { buildSimMatchup } from '../../domain/utils/simMatchup';
import GameSimCoachPanel from './GameSimCoachPanel';
import GameSimHeader from './GameSimHeader';
import GameSimWorkspace, { type GameSimDetail } from './GameSimWorkspace';
import WinProbabilityChart from '../game/WinProbabilityChart';
import { useGameSim } from './useGameSim';

export type GameSimCloseOutcome = 'cancelled' | 'discarded' | 'completed';

type GameSimModalProps = {
  open: boolean;
  gameId: number | null;
  onClose: (outcome: GameSimCloseOutcome) => void;
};

const GameSimModal = ({ open, gameId, onClose }: GameSimModalProps) => {
  const theme = useTheme();
  const navigate = useNavigate();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const isDesktop = useMediaQuery(theme.breakpoints.up('lg'));
  const [activeDetail, setActiveDetail] = useState<GameSimDetail>('probability');
  const [discardOpen, setDiscardOpen] = useState(false);
  const { state, actions } = useGameSim({ gameId });

  useEffect(() => {
    if (open && gameId) {
      setActiveDetail('probability');
      setDiscardOpen(false);
      void actions.start();
    }
    // The session intentionally restarts only when the selected modal/game changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId, open]);

  const finishClose = (outcome: GameSimCloseOutcome) => {
    actions.reset();
    setDiscardOpen(false);
    onClose(outcome);
  };

  const requestClose = () => {
    if (!state.canClose) return;
    if (state.error?.kind === 'finalization') return;
    if (state.isGameComplete) {
      finishClose('completed');
    } else if (state.hasProgress) {
      setDiscardOpen(true);
    } else {
      finishClose('cancelled');
    }
  };

  const viewGameSummary = () => {
    if (!gameId || !state.isGameComplete) return;
    const completedGameId = gameId;
    finishClose('completed');
    navigate(`/game/${completedGameId}`);
  };

  const game = state.gameData;
  const matchup = game
    ? buildSimMatchup(game, {
        isTeamAOnOffense: state.isTeamAOnOffense,
        currentDriveNum: state.isSimulationComplete ? null : state.situation.driveNum,
        quarter: state.quarter,
        clockSecondsLeft: state.clockSecondsLeft,
        inOvertime: state.inOvertime,
        overtimeCount: state.overtimeCount,
        timeoutsRemainingA: state.timeoutsRemainingA,
        timeoutsRemainingB: state.timeoutsRemainingB,
      })
    : null;
  const focusIsTeamA = game?.teamB.id !== state.userTeamId;
  const closeButton = (
    <IconButton
      onClick={requestClose}
      disabled={!state.canClose || state.error?.kind === 'finalization'}
      aria-label="Close live simulation"
      title="Close live simulation"
      sx={{
        width: 40,
        height: 40,
        ...(isDesktop && {
          position: 'absolute',
          top: 16,
          right: 16,
          zIndex: 1,
        }),
      }}
    >
      <CloseIcon fontSize="small" />
    </IconButton>
  );
  const scoreboard = matchup && (
    <GameSimHeader
      matchup={matchup}
      isComplete={state.isGameComplete}
      closeAction={isDesktop ? null : closeButton}
    />
  );

  const errorActions =
    state.error?.kind === 'preparation' ? (
      <Button variant="outlined" size="small" onClick={() => void actions.retryPreparation()}>
        Try Again
      </Button>
    ) : state.error?.kind === 'finalization' ? (
      <Button variant="outlined" size="small" onClick={() => window.location.reload()}>
        Reload Application
      </Button>
    ) : null;

  const drivesPanel = matchup ? (
    state.drives.length > 0 ? (
      <DriveSummary
        drives={state.drives}
        variant="modal"
        matchup={matchup}
        kickoffPending={state.kickoffPending}
        embedded
      />
    ) : (
      <Typography variant="body2" sx={{ color: 'text.secondary', py: 1, textAlign: 'center' }}>
        No drives yet
      </Typography>
    )
  ) : null;

  const score = state.scoringPlay;
  const field = matchup ? (
    <FootballField
      currentYardLine={state.situation.fieldPosition}
      homeTeam={matchup.homeTeam}
      awayTeam={matchup.awayTeam}
      neutralSite={matchup.neutralSite}
      isOffenseLeftToRight={state.isTeamAOnOffense === state.openingIsTeamA}
      down={state.situation.down}
      yardsToGo={state.situation.yardsLeft}
      kickoffPending={state.kickoffPending}
      tryPending={state.tryPending}
      previousPlay={state.situation.previousPlay}
      scoringPlay={score}
    />
  ) : null;

  return (
    <>
      <Dialog
        open={open}
        onClose={requestClose}
        maxWidth="xl"
        fullWidth
        fullScreen={fullScreen}
        aria-labelledby="live-simulation-title"
        slotProps={{
          paper: {
            variant: 'outlined',
            sx: {
              height: fullScreen ? '100dvh' : 'min(92dvh, 920px)',
              maxHeight: fullScreen ? '100dvh' : 'min(92dvh, 920px)',
              overflow: 'hidden',
            },
          },
        }}
      >
        <DialogTitle
          id="live-simulation-title"
          sx={{
            position: 'absolute',
            width: 1,
            height: 1,
            p: 0,
            m: -1,
            overflow: 'hidden',
            clip: 'rect(0 0 0 0)',
            whiteSpace: 'nowrap',
            border: 0,
          }}
        >
          Live simulation
        </DialogTitle>
        {isDesktop && scoreboard && closeButton}
        <DialogContent
          sx={{
            p: { xs: 1, sm: 1.5, lg: 2 },
            display: 'flex',
            flexDirection: 'column',
            gap: 1.25,
            minHeight: 0,
            overflow: 'hidden',
            backgroundColor: 'background.default',
          }}
        >
          {!isDesktop && scoreboard}
          {!scoreboard && (
            <Box
              sx={{
                minHeight: 72,
                display: 'grid',
                placeItems: 'center',
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1,
                backgroundColor: 'background.paper',
                flexShrink: 0,
              }}
            >
              <Typography variant="subtitle1">Live Simulation</Typography>
            </Box>
          )}

          {state.error && (
            <Alert severity="error" action={errorActions} sx={{
              flexShrink: 0,
              mr: { lg: scoreboard ? 5.5 : 0 },
            }}>
              {state.error.kind === 'finalization'
                ? 'The game finished, but its result could not be saved. Reload to reconcile with IndexedDB.'
                : state.error.message}
            </Alert>
          )}

          {!game && state.phase !== 'error' ? (
            <Stack
              spacing={1.5}
              sx={{ alignItems: 'center', justifyContent: 'center', minHeight: 0, flex: 1 }}
            >
              <CircularProgress size={36} />
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                Preparing simulation…
              </Typography>
            </Stack>
          ) : game && matchup ? (
            <Box
              sx={{
                minHeight: 0,
                flex: 1,
                overflowY: { xs: 'auto', lg: 'hidden' },
                scrollbarWidth: 'thin',
              }}
            >
              <GameSimWorkspace
                isDesktop={isDesktop}
                scoreboard={isDesktop ? scoreboard : null}
                activeDetail={activeDetail}
                onDetailChange={setActiveDetail}
                field={field}
                probability={(
                  <WinProbabilityChart
                    points={state.winProbability}
                    team={focusIsTeamA ? game.teamA : game.teamB}
                    opponent={focusIsTeamA ? game.teamB : game.teamA}
                    focusIsTeamA={focusIsTeamA}
                    complete={state.isSimulationComplete}
                    showCurrentProbability
                  />
                )}
                drives={drivesPanel}
                situationLabel={state.situation.label}
                driveNumber={(state.situation.driveNum ?? 0) + 1}
                lastPlayText={state.situation.lastPlayText}
                scoreAnnouncement={score ? `${score.teamName}. ${score.label}. +${score.points}.` : ''}
                coachPanel={(
                  <GameSimCoachPanel
                    phase={state.phase}
                    coachingEnabled={state.coachingEnabled}
                    isGameComplete={state.isGameComplete}
                    decisionPrompt={state.decisionPrompt}
                    onAdvance={(scope) => void actions.advance(scope)}
                    onDecision={(decision) => void actions.advance('play', decision)}
                    managementSide={state.userSide}
                    selectedTempo={state.selectedTempo}
                    timeoutAfterPlay={state.timeoutAfterPlay}
                    canUseTimeout={state.canUseTimeout}
                    canShowSpike={state.canShowSpike}
                    canShowKneel={state.canShowKneel}
                    onTempoChange={actions.setTempo}
                    onTimeoutChange={actions.setTimeoutAfterPlay}
                    onClose={requestClose}
                    onViewGameSummary={viewGameSummary}
                  />
                )}
              />
            </Box>
          ) : null}
        </DialogContent>
      </Dialog>
      <Dialog
        open={discardOpen}
        onClose={() => setDiscardOpen(false)}
        aria-labelledby="discard-simulation-title"
      >
        <DialogTitle id="discard-simulation-title">Discard this simulation?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            This game has not been saved. Closing now will discard every simulated play, and the
            game will restart from the beginning next time.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDiscardOpen(false)}>Keep Simulating</Button>
          <Button color="error" onClick={() => finishClose('discarded')}>
            Discard Simulation
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default GameSimModal;
