import {
  Box,
  Button,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import type { ClockTempo } from '../../types/db';
import GameSimDecisionControls from './GameSimDecisionControls';
import GameSimManagementControls from './GameSimManagementControls';
import type {
  GameSimUserSide,
  SimulationAdvanceScope,
  SimulationDecision,
  SimulationDecisionPrompt,
  SimulationPhase,
} from './gameSimTypes';

type GameSimCoachPanelProps = {
  phase: SimulationPhase;
  coachingEnabled: boolean;
  isGameComplete: boolean;
  decisionPrompt: SimulationDecisionPrompt | null;
  onAdvance: (scope: SimulationAdvanceScope) => void;
  onDecision: (decision: SimulationDecision) => void;
  managementSide: GameSimUserSide;
  selectedTempo: ClockTempo | 'auto';
  timeoutAfterPlay: boolean;
  canUseTimeout: boolean;
  canShowSpike: boolean;
  canShowKneel: boolean;
  onTempoChange: (tempo: ClockTempo | 'auto') => void;
  onTimeoutChange: (armed: boolean) => void;
  onClose: () => void;
  onViewGameSummary: () => void;
};

const GameSimCoachPanel = ({
  phase,
  coachingEnabled,
  isGameComplete,
  decisionPrompt,
  onAdvance,
  onDecision,
  managementSide,
  selectedTempo,
  timeoutAfterPlay,
  canUseTimeout,
  canShowSpike,
  canShowKneel,
  onTempoChange,
  onTimeoutChange,
  onClose,
  onViewGameSummary,
}: GameSimCoachPanelProps) => {
  const busy = phase === 'advancing' || phase === 'finalizing';
  const disabled = phase !== 'ready';
  const busyLabel = phase === 'finalizing' ? 'Saving final result…' : 'Simulating…';
  const isTry = decisionPrompt?.type === 'try';
  const showManagement = coachingEnabled && Boolean(managementSide) && !isTry;

  if (isGameComplete) {
    return (
      <Paper variant="outlined" sx={{ p: { xs: 2, lg: 1 } }}>
        <Stack
          spacing={{ xs: 1.5, lg: 1 }}
          sx={{
            flexDirection: { lg: 'row' },
            alignItems: { lg: 'center' },
            justifyContent: { lg: 'space-between' },
          }}
        >
          <Box>
            <Typography variant="h6" sx={{ fontSize: { lg: '1rem' } }}>Game complete</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              The final result and game detail have been saved.
            </Typography>
          </Box>
          <Stack direction="row" spacing={0.75}>
            <Button variant="outlined" onClick={onViewGameSummary}>Game Summary</Button>
            <Button variant="contained" onClick={onClose} sx={{ minWidth: { lg: 120 } }}>Close</Button>
          </Stack>
        </Stack>
      </Paper>
    );
  }

  return (
    <Paper variant="outlined" sx={{
      overflow: 'hidden',
      '& .MuiButton-root': {
        minWidth: 0,
        minHeight: { xs: 40, lg: 34 },
        px: 0.75,
        py: 0.4,
        fontSize: '0.75rem',
      },
    }}>
      {coachingEnabled && (
        <GameSimDecisionControls
          decisionPrompt={decisionPrompt}
          disabled={disabled}
          onDecision={onDecision}
        />
      )}

      <Box
        sx={{
          display: 'grid',
          borderTop: theme => coachingEnabled ? `1px solid ${theme.palette.divider}` : 0,
          gridTemplateColumns: {
            lg: showManagement ? 'minmax(0, 1fr) minmax(245px, 0.8fr)' : 'minmax(0, 1fr)',
          },
          alignItems: { lg: 'stretch' },
        }}
      >
        {showManagement && managementSide && (
          <GameSimManagementControls
            managementSide={managementSide}
            selectedTempo={selectedTempo}
            timeoutAfterPlay={timeoutAfterPlay}
            canUseTimeout={canUseTimeout}
            canShowSpike={canShowSpike}
            canShowKneel={canShowKneel}
            disabled={disabled}
            onDecision={onDecision}
            onTempoChange={onTempoChange}
            onTimeoutChange={onTimeoutChange}
          />
        )}

        <Box
          component="section"
          aria-label="Simulation shortcuts"
          sx={{
            p: 1.25,
            borderLeft: theme => ({ lg: showManagement ? `1px solid ${theme.palette.divider}` : 0 }),
            borderTop: theme => ({ xs: showManagement ? `1px solid ${theme.palette.divider}` : 0, lg: 0 }),
            minWidth: 0,
          }}
        >
          <Stack spacing={0.5}>
            <Stack direction="row" spacing={0.75} sx={{ alignItems: 'baseline', minWidth: 0 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
                {coachingEnabled ? 'Simulate' : 'Simulation controls'}
              </Typography>
              <Typography component="span" variant="caption" role="status" sx={{ color: 'text.secondary' }}>
                {busy ? busyLabel : ''}
              </Typography>
            </Stack>
            <Box aria-label="Simulation shortcut actions" sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: 0.5,
              '& .MuiButton-root': { whiteSpace: 'nowrap' },
            }}>
              <Button variant="outlined" size="small" onClick={() => onAdvance('play')} disabled={disabled}>
                Sim Play
              </Button>
              <Button variant="outlined" size="small" onClick={() => onAdvance('drive')} disabled={disabled}>
                Sim Drive
              </Button>
              <Button variant="outlined" size="small" onClick={() => onAdvance('game')} disabled={disabled}>
                Sim to End
              </Button>
            </Box>
          </Stack>
        </Box>
      </Box>
    </Paper>
  );
};

export default GameSimCoachPanel;
