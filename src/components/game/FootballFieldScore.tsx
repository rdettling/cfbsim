import { alpha, Box } from '@mui/material';
import { keyframes } from '@mui/material/styles';
import type { LiveScoringPlay } from '../../types/game';

const SCORE_DURATION = '1.4s';
const SCORE_ACCENT = '#ffdd60';
const motionQuery = '@media (prefers-reduced-motion: no-preference)';
const dismissScore = keyframes`to { opacity: 0; }`;
const sweepEndZone = keyframes`
  0%, 72%, 100% { opacity: 0; }
  16% { opacity: 1; }
`;
const showBanner = keyframes`
  0% { opacity: 0; transform: translateY(8px) scale(.97); }
  14%, 75% { opacity: 1; transform: translateY(0) scale(1); }
  100% { opacity: 0; transform: translateY(-4px) scale(1); }
`;

const FootballFieldScore = ({ score }: { score: LiveScoringPlay }) => (
  <Box
    aria-hidden="true"
    sx={{
      position: 'absolute',
      inset: 0,
      display: 'grid',
      placeItems: 'center',
      pointerEvents: 'none',
      zIndex: 2,
      animation: `${dismissScore} ${SCORE_DURATION} step-end forwards`,
    }}
  >
    <Box sx={{
      position: 'absolute',
      insetBlock: 0,
      [score.endZone]: 0,
      width: '34%',
      backgroundImage: `linear-gradient(to ${score.endZone === 'left' ? 'right' : 'left'}, ${alpha(SCORE_ACCENT, 0.64)}, ${alpha(SCORE_ACCENT, 0.2)} 35%, transparent)`,
      [motionQuery]: { animation: `${sweepEndZone} ${SCORE_DURATION} ease-out both` },
    }} />
    <Box sx={{
      position: 'relative',
      display: 'flex',
      alignItems: 'center',
      gap: 'clamp(8px, 2.8cqw, 18px)',
      maxWidth: 'calc(100% - 24px)',
      px: 'clamp(10px, 3.1cqw, 24px)',
      py: 'clamp(6px, 1.7cqw, 13px)',
      border: '1px solid',
      borderColor: alpha(SCORE_ACCENT, 0.64),
      borderRadius: 1,
      bgcolor: '#142d22',
      color: 'common.white',
      [motionQuery]: { animation: `${showBanner} ${SCORE_DURATION} ease-out both` },
    }}>
      <Box sx={{ minWidth: 0, lineHeight: 1.15 }}>
        <Box component="span" sx={{ display: 'block', fontSize: 'clamp(11px, 2.4cqw, 15px)', fontWeight: 650 }}>
          {score.teamName}
        </Box>
        <Box component="strong" sx={{ fontSize: 'clamp(13px, 4cqw, 29px)', letterSpacing: '0.035em', textTransform: 'uppercase' }}>
          {score.label}
        </Box>
      </Box>
      <Box component="span" sx={{
        flexShrink: 0,
        px: 0.7,
        py: 0.3,
        borderRadius: '4px',
        bgcolor: SCORE_ACCENT,
        color: '#2b220d',
        fontSize: 'clamp(13px, 3.7cqw, 24px)',
        fontWeight: 800,
        fontVariantNumeric: 'tabular-nums',
      }}>
        {`+${score.points}`}
      </Box>
    </Box>
  </Box>
);

export default FootballFieldScore;
