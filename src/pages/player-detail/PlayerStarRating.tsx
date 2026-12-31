import { Stack, Typography } from '@mui/material';
import { StarRating } from '../../components/ui/StarRating';

type PlayerStarRatingProps = {
  label: string;
  value: number;
};

export const PlayerStarRating = ({ label, value }: PlayerStarRatingProps) => (
  <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
    <Typography aria-hidden="true" variant="caption"
      sx={{ width: 78, flexShrink: 0, color: 'text.secondary', fontWeight: 600 }}>
      {label}
    </Typography>
    <StarRating value={value} label={label} size={14} />
  </Stack>
);
