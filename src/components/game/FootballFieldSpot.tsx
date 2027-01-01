import { Box } from '@mui/material';
import { keyframes } from '@mui/material/styles';
import { getVersionedStaticAssetUrl } from '../../constants/staticAssets';

type FootballFieldSpotProps = {
  ballPosition: number;
  label: string;
  labelSide: 'left' | 'right' | 'center';
  trail: { start: number; yards: number } | null;
};

const BALL_ROW = '55%';
const PLAY_MOTION = '260ms';
const motionQuery = '@media (prefers-reduced-motion: no-preference)';
const moveSpot = keyframes`from { left: var(--previous-spot); }`;
const revealTrail = keyframes`from { opacity: 0; }`;

const FootballFieldSpot = ({ ballPosition, label, labelSide, trail }: FootballFieldSpotProps) => {
  const trailColor = trail && trail.yards > 0 ? '#ffb27c' : '#ff9592';
  // Keep the label inside the field when the spot is close to an edge.
  const labelOffset = labelSide === 'left'
    ? `max(calc(-100% - 6px), calc(3px - ${ballPosition}cqw))`
    : labelSide === 'right'
      ? `min(6px, calc(${100 - ballPosition}cqw - 100% - 3px))`
      : '-50%';

  return (
    <>
      {trail && (
        <Box sx={{
          position: 'absolute',
          inset: 0,
          color: trailColor,
          pointerEvents: 'none',
          [motionQuery]: { animation: `${revealTrail} ${PLAY_MOTION} step-end` },
        }}>
          <Box sx={{
            position: 'absolute',
            top: BALL_ROW,
            left: `${Math.min(trail.start, ballPosition)}%`,
            width: `${Math.abs(trail.start - ballPosition)}%`,
            height: '2px',
            transform: 'translateY(-50%)',
            bgcolor: 'currentColor',
          }} />
          <Box sx={{
            position: 'absolute',
            top: BALL_ROW,
            left: `${trail.start}%`,
            width: 'clamp(5px, 1.45cqw, 9px)',
            aspectRatio: '1',
            boxSizing: 'border-box',
            transform: 'translate(-50%, -50%)',
            border: '1.5px solid currentColor',
            borderRadius: '50%',
            bgcolor: '#173d2a',
          }} />
          <Box component="span" sx={{
            position: 'absolute',
            top: '65%',
            left: `clamp(29px, ${(trail.start + ballPosition) / 2}%, calc(100% - 29px))`,
            transform: 'translateX(-50%)',
            px: 0.6,
            py: 0.25,
            borderRadius: '3px',
            bgcolor: '#142d22',
            fontSize: 'clamp(9px, 2.2cqw, 12px)',
            lineHeight: 1,
            fontWeight: 750,
            whiteSpace: 'nowrap',
            fontVariantNumeric: 'tabular-nums',
            zIndex: 1,
          }}>
            {`${trail.yards > 0 ? '+' : ''}${trail.yards} YDS`}
          </Box>
        </Box>
      )}
      <Box sx={{
        position: 'absolute',
        insetBlock: 0,
        left: `${ballPosition}%`,
        width: 0,
        ...(trail && {
          '--previous-spot': `${trail.start}%`,
          [motionQuery]: { animation: `${moveSpot} ${PLAY_MOTION} cubic-bezier(.22, .61, .36, 1)` },
        }),
      }}>
        <Box sx={{
          position: 'absolute',
          insetBlock: 0,
          width: '2px',
          transform: 'translateX(-50%)',
          bgcolor: '#89d7ff',
        }} />
        <Box component="span" sx={{
          position: 'absolute',
          top: labelSide === 'center' ? '25%' : '32%',
          left: 0,
          transform: `translate(${labelOffset}, -50%)`,
          px: 0.75,
          py: 0.25,
          borderRadius: '3px',
          color: 'common.white',
          bgcolor: '#142d22',
          fontSize: 'clamp(9px, 2.2cqw, 12px)',
          fontWeight: 750,
          whiteSpace: 'nowrap',
        }}>
          {label}
        </Box>
        <Box
          component="img"
          src={getVersionedStaticAssetUrl('/logos/football.webp')}
          alt=""
          sx={{
            position: 'absolute',
            top: BALL_ROW,
            width: 'clamp(14px, 4.2cqw, 26px)',
            aspectRatio: '1',
            boxSizing: 'border-box',
            transform: 'translate(-50%, -50%)',
            objectFit: 'contain',
            bgcolor: '#173d2a',
            border: '1px solid #d6ede0',
            borderRadius: '50%',
            zIndex: 1,
          }}
        />
      </Box>
    </>
  );
};

export default FootballFieldSpot;
