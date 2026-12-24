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
  const disabled = phase !== 'ready';
  const busyLabel = phase === 'finalizing' ? 'Saving final result…' : phase === 'advancing' ? 'Simulating…' : '';
  const canManageClock = coachingEnabled && Boolean(managementSide) && decisionPrompt?.type !== 'try';
  const timeoutAvailable = canManageClock && canUseTimeout;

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

  const timeoutLabel = !timeoutAvailable
    ? 'Timeout unavailable'
    : timeoutAfterPlay ? 'Timeout armed' : 'Timeout';

  return (
    <Paper variant="outlined" sx={{
      overflow: 'hidden',
      containerType: 'inline-size',
      '& .MuiButton-root': {
        minWidth: 0,
        minHeight: 36,
        px: 0.5,
        py: 0.4,
        fontSize: '0.75rem',
        lineHeight: 1.15,
      },
    }}>
      <Box component="section" aria-label="Simulation shortcuts" sx={{
        display: 'grid',
        gridTemplateColumns: 'auto minmax(0, 1fr)',
        gridTemplateAreas: '"label status" "actions actions"',
        alignItems: 'center',
        columnGap: 1,
        rowGap: 0.5,
        p: 1,
        backgroundColor: 'background.default',
        borderBottom: coachingEnabled ? '1px solid' : 0,
        borderColor: 'divider',
        '@container (min-width: 42rem)': {
          gridTemplateColumns: 'auto minmax(0, 1fr) auto',
          gridTemplateAreas: '"label actions status"',
          columnGap: 1.5,
          px: 1.25,
        },
      }}>
        <Typography variant="caption" sx={{ gridArea: 'label', fontWeight: 700, color: 'text.secondary' }}>
          {coachingEnabled ? 'Simulate' : 'Simulation controls'}
        </Typography>
        <Box role="group" aria-label="Simulation shortcut actions" sx={{
          gridArea: 'actions',
          display: 'grid',
          gridTemplateColumns: coachingEnabled
            ? 'repeat(2, minmax(0, 1fr)) repeat(2, minmax(0, 1.15fr))'
            : 'repeat(3, minmax(0, 1fr))',
          gap: 0.5,
          '& .MuiButton-outlined:not(:disabled)': { bgcolor: 'background.paper' },
          '@container (max-width: 18rem)': {
            '& .MuiButton-root': { px: 0.25, fontSize: '0.6875rem' },
          },
          '@container (min-width: 42rem)': {
            gridTemplateColumns: coachingEnabled
              ? 'repeat(3, 6rem) 7rem'
              : 'repeat(3, 6rem)',
          },
        }}>
          <Button variant="outlined" size="small" disabled={disabled} onClick={() => onAdvance('play')}>
            Sim Play
          </Button>
          <Button variant="outlined" size="small" disabled={disabled} onClick={() => onAdvance('drive')}>
            Sim Drive
          </Button>
          <Button variant="outlined" size="small" disabled={disabled} onClick={() => onAdvance('game')}>
            Sim to End
          </Button>
          {coachingEnabled && (
            <Button
              size="small"
              variant={timeoutAfterPlay ? 'contained' : 'outlined'}
              color={timeoutAfterPlay ? 'warning' : 'primary'}
              disabled={disabled || !timeoutAvailable}
              aria-label={timeoutLabel === 'Timeout' ? 'Timeout after play' : timeoutLabel}
              aria-pressed={timeoutAfterPlay}
              onClick={() => onTimeoutChange(!timeoutAfterPlay)}
            >
              {timeoutLabel}
            </Button>
          )}
        </Box>
        <Typography component="span" variant="caption" role="status" sx={{
          gridArea: 'status',
          justifySelf: 'end',
          color: 'text.secondary',
        }}>
          {busyLabel}
        </Typography>
      </Box>
      {coachingEnabled && (
        <GameSimDecisionControls
          headerActions={canManageClock && managementSide === 'offense' && (
            <GameSimManagementControls
              selectedTempo={selectedTempo}
              canShowSpike={canShowSpike}
              canShowKneel={canShowKneel}
              disabled={disabled}
              onDecision={onDecision}
              onTempoChange={onTempoChange}
            />
          )}
          decisionPrompt={decisionPrompt}
          disabled={disabled}
          onDecision={onDecision}
        />
      )}
    </Paper>
  );
};

export default GameSimCoachPanel;
