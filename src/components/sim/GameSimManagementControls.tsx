import { Box, Button, NativeSelect, OutlinedInput, Typography } from '@mui/material';
import type { ClockTempo } from '../../types/db';
import type { SimulationDecision } from './gameSimTypes';

type GameSimManagementControlsProps = {
  selectedTempo: ClockTempo | 'auto';
  canShowSpike: boolean;
  canShowKneel: boolean;
  disabled: boolean;
  onDecision: (decision: SimulationDecision) => void;
  onTempoChange: (tempo: ClockTempo | 'auto') => void;
};

const TEMPO_OPTIONS: Array<{ value: ClockTempo | 'auto'; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: 'normal', label: 'Normal' },
  { value: 'hurry_up', label: 'Hurry' },
  { value: 'chew_clock', label: 'Chew' },
];

const GameSimManagementControls = ({
  selectedTempo,
  canShowSpike,
  canShowKneel,
  disabled,
  onDecision,
  onTempoChange,
}: GameSimManagementControlsProps) => (
  <Box role="group" aria-label="Game management" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
    <Box component="label" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
      <Typography component="span" variant="caption" sx={{ color: 'text.secondary' }}>Tempo</Typography>
      <NativeSelect
        value={selectedTempo}
        onChange={event => onTempoChange(event.target.value as ClockTempo | 'auto')}
        disabled={disabled}
        variant="outlined"
        input={<OutlinedInput size="small" />}
        inputProps={{ 'aria-label': 'Offensive tempo' }}
        sx={{ fontSize: '0.75rem', '& .MuiNativeSelect-select': { py: 0.75, pl: 0.75 } }}
      >
        {TEMPO_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
      </NativeSelect>
    </Box>
    {(canShowSpike || canShowKneel) && (
      <Box role="group" aria-label="Clock action calls" sx={{ display: 'flex', gap: 0.5 }}>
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
