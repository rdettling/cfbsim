import { Box, Typography } from '@mui/material';

export const GameSwing = ({
  chances,
  biggestRise,
  biggestFall,
}: {
  chances: readonly number[];
  biggestRise: number;
  biggestFall: number;
}) => {
  const width = 116;
  const height = 25;
  const path = chances.map((chance, index) =>
    `${(index / (chances.length - 1) * width).toFixed(1)},${((1 - chance) * (height - 4) + 2).toFixed(1)}`,
  ).join(' ');

  return (
    <Box sx={{ display: 'inline-flex', flexDirection: 'column', gap: 0.25 }}>
      <Box
        component="svg"
        role="img"
        aria-label="Winner’s win probability by play"
        viewBox={`0 0 ${width} ${height}`}
        sx={{ width, height, color: 'primary.main' }}
      >
        <line x1="0" x2={width} y1={height / 2} y2={height / 2} stroke="currentColor" opacity="0.3" />
        <polyline points={path} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      </Box>
      <Typography variant="caption" sx={{ color: 'text.secondary', whiteSpace: 'nowrap' }}>
        +{Math.round(biggestRise * 100)} / −{Math.round(biggestFall * 100)} pp
      </Typography>
    </Box>
  );
};
