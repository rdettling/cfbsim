import { Box, Button, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import type { ClockTempo } from '../../types/db';
import type { GameSimUserSide, SimulationDecision } from './gameSimTypes';

type GameSimManagementControlsProps = {
  managementSide: Exclude<GameSimUserSide, null>;
  selectedTempo: ClockTempo | 'auto';
  timeoutAfterPlay: boolean;
  canUseTimeout: boolean;
  canShowSpike: boolean;
  canShowKneel: boolean;
  disabled: boolean;
  onDecision: (decision: SimulationDecision) => void;
  onTempoChange: (tempo: ClockTempo | 'auto') => void;
  onTimeoutChange: (armed: boolean) => void;
};

const TEMPO_OPTIONS: Array<{ value: ClockTempo | 'auto'; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: 'normal', label: 'Normal' },
  { value: 'hurry_up', label: 'Hurry' },
  { value: 'chew_clock', label: 'Chew' },
];

const GameSimManagementControls = ({
  managementSide,
  selectedTempo,
  timeoutAfterPlay,
  canUseTimeout,
  canShowSpike,
  canShowKneel,
  disabled,
  onDecision,
  onTempoChange,
  onTimeoutChange,
}: GameSimManagementControlsProps) => (
  <Box component="section" aria-label="Game management" sx={{
    p: 1.25,
    display: 'grid',
    gridTemplateColumns: managementSide === 'offense' ? 'minmax(0, 1fr) auto' : 'minmax(0, 1fr)',
    alignItems: 'end',
    gap: 0.75,
    minWidth: 0,
  }}>
    {managementSide === 'offense' && (
      <Box sx={{ display: 'grid', minWidth: 0, gap: 0.5 }}>
        <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700 }}>Tempo</Typography>
        <ToggleButtonGroup
          size="small"
          exclusive
          fullWidth
          value={selectedTempo}
          onChange={(_, tempo: ClockTempo | 'auto' | null) => {
            if (tempo) onTempoChange(tempo);
          }}
          aria-label="Offensive tempo"
          disabled={disabled}
          sx={{
            '& .MuiToggleButton-root': {
              flex: 1,
              minWidth: 0,
              minHeight: { xs: 40, lg: 34 },
              px: 0.4,
              py: 0.25,
              fontSize: '0.75rem',
              textTransform: 'none',
            },
          }}
        >
          {TEMPO_OPTIONS.map(option => (
            <ToggleButton key={option.value} value={option.value}>{option.label}</ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Box>
    )}
    <Button
      size="small"
      variant={timeoutAfterPlay ? 'contained' : 'outlined'}
      color={timeoutAfterPlay ? 'warning' : 'primary'}
      disabled={disabled || !canUseTimeout}
      aria-label={!canUseTimeout ? 'Timeout unavailable' : timeoutAfterPlay ? 'Timeout armed' : 'Timeout after play'}
      aria-pressed={timeoutAfterPlay}
      onClick={() => onTimeoutChange(!timeoutAfterPlay)}
      sx={{ justifySelf: 'start' }}
    >
      {!canUseTimeout ? 'Timeout unavailable' : timeoutAfterPlay ? 'Timeout armed' : 'Timeout'}
    </Button>
    {(canShowSpike || canShowKneel) && (
      <Box role="group" aria-label="Clock action calls" sx={{ gridColumn: '1 / -1', display: 'flex', gap: 0.5 }}>
        {canShowSpike && (
          <Button variant="outlined" size="small" disabled={disabled}
            onClick={() => onDecision({ kind: 'clock_management', action: 'spike' })}>Spike</Button>
        )}
        {canShowKneel && (
          <Button variant="outlined" size="small" disabled={disabled}
            onClick={() => onDecision({ kind: 'clock_management', action: 'kneel' })}>Kneel</Button>
        )}
      </Box>
    )}
  </Box>
);

export default GameSimManagementControls;
