import { Button, Stack, TextField } from '@mui/material';

export const RecruitingBidControls = ({
  name, points, availablePoints, perProspectCap, disabled, onChange,
}: {
  name: string;
  points: number;
  availablePoints: number;
  perProspectCap: number;
  disabled: boolean;
  onChange: (points: number) => void;
}) => {
  const maximum = Math.max(0, Math.min(perProspectCap, availablePoints + points));

  return (
    <Stack direction="row" sx={{ alignItems: 'center', gap: { xs: 0.2, sm: 0.5 } }}>
      <TextField size="small" type="number" value={points} disabled={disabled}
        error={points > maximum || points < 0 || !Number.isInteger(points)}
        onChange={event => onChange(Number(event.target.value))}
        slotProps={{ htmlInput: { min: 0, max: maximum, step: 1, 'aria-label': `Points for ${name}` } }}
        sx={{ width: { xs: 58, sm: 65 }, '& input': { textAlign: 'center', fontVariantNumeric: 'tabular-nums', px: 0.5 } }} />
      <Button size="small" onClick={() => onChange(maximum)}
        disabled={disabled || points >= maximum} aria-label={`Max points for ${name}`}
        sx={{ minWidth: 0, px: 0.75 }}>
        Max
      </Button>
    </Stack>
  );
};
