import { Box } from '@mui/material';
import { getVersionedStaticAssetUrl } from '../../constants/staticAssets';

const STAR_SLOTS = [1, 2, 3, 4, 5] as const;
const starUrl = getVersionedStaticAssetUrl('/logos/star.webp');

export const StarRating = ({ value, label, size = 12 }: {
  value: number;
  label?: string;
  size?: number;
}) => {
  const earned = Math.min(Math.max(value, 0), STAR_SLOTS.length);

  return (
    <Box component="span" role="img"
      aria-label={label ? `${label} ${earned} out of 5` : `${earned} out of 5 stars`}
      sx={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle', flexShrink: 0, gap: '2px' }}>
      {STAR_SLOTS.map(slot => (
        <Box key={slot} component="img" src={starUrl} alt=""
          sx={{ display: 'block', width: size, height: size, objectFit: 'contain',
            filter: slot <= earned ? 'none' : 'grayscale(1) brightness(0.45)',
            opacity: slot <= earned ? 1 : 0.28 }} />
      ))}
    </Box>
  );
};
