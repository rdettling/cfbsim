import { alpha, Box, Typography } from '@mui/material';
import { useLayoutEffect, useRef, useState } from 'react';

export type FieldTeam = {
  name: string;
  mascot?: string;
  colorPrimary?: string;
  colorSecondary?: string;
};

const END_ZONE_CROSS_AXIS_FILL = 0.7;
const END_ZONE_INLINE_AXIS_FILL = 0.82;
const END_ZONE_FALLBACK_FONT_SIZE = 16;

type EndZoneWordmarkMetrics = {
  endZoneWidth: number;
  endZoneHeight: number;
  measuredFontSize: number;
  measuredTextWidth: number;
};

export const calculateEndZoneWordmarkFontSize = ({
  endZoneWidth,
  endZoneHeight,
  measuredFontSize,
  measuredTextWidth,
}: EndZoneWordmarkMetrics) => {
  const values = [endZoneWidth, endZoneHeight, measuredFontSize, measuredTextWidth];
  if (values.some(value => !Number.isFinite(value) || value <= 0)) return null;

  const crossAxisLimit = endZoneWidth * END_ZONE_CROSS_AXIS_FILL;
  const inlineAxisLimit = measuredFontSize
    * ((endZoneHeight * END_ZONE_INLINE_AXIS_FILL) / measuredTextWidth);
  return Math.round(Math.min(crossAxisLimit, inlineAxisLimit) * 10) / 10;
};

const FootballFieldEndZone = ({
  team,
  label,
  side,
  width,
}: {
  team: FieldTeam;
  label: string;
  side: 'left' | 'right';
  width: string;
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const [fontSize, setFontSize] = useState(END_ZONE_FALLBACK_FONT_SIZE);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const labelElement = labelRef.current;
    if (!container || !labelElement) return undefined;

    let active = true;
    const measure = () => {
      const measuredFontSize = Number.parseFloat(getComputedStyle(labelElement).fontSize);
      const nextFontSize = calculateEndZoneWordmarkFontSize({
        endZoneWidth: container.clientWidth,
        endZoneHeight: container.clientHeight,
        measuredFontSize,
        measuredTextWidth: labelElement.scrollWidth,
      });
      if (nextFontSize === null || !active) return;
      setFontSize(current => Math.abs(current - nextFontSize) < 0.1
        ? current
        : nextFontSize);
    };

    measure();

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
    } else {
      resizeObserver = new ResizeObserver(measure);
      resizeObserver.observe(container);
    }

    void document.fonts.ready.then(() => {
      if (active) measure();
    });

    return () => {
      active = false;
      resizeObserver?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [label]);

  return (
    <Box
      ref={containerRef}
      sx={{
        position: 'absolute',
        inset: side === 'left' ? '0 auto 0 0' : '0 0 0 auto',
        width,
        boxSizing: 'border-box',
        border: '1px solid',
        borderColor: theme => alpha(theme.palette.common.white, 0.45),
        overflow: 'hidden',
        backgroundColor: team.colorPrimary || 'primary.dark',
        color: team.colorSecondary || 'common.white',
      }}
    >
      <Typography
        ref={labelRef}
        component="span"
        sx={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          display: 'inline-block',
          color: 'inherit',
          fontSize: `${fontSize}px`,
          fontWeight: 900,
          lineHeight: 1,
          letterSpacing: { xs: '0.055em', sm: '0.075em' },
          textTransform: 'uppercase',
          textShadow: theme =>
            `0 1px 1px ${alpha(theme.palette.common.black, 0.62)}, 0 0 4px ${alpha(theme.palette.common.black, 0.3)}`,
          WebkitTextStroke: theme => `0.75px ${alpha(theme.palette.common.black, 0.5)}`,
          paintOrder: 'stroke fill',
          transform: side === 'left'
            ? 'translate(-50%, -50%) rotate(-90deg)'
            : 'translate(-50%, -50%) rotate(90deg)',
          whiteSpace: 'nowrap',
        }}
      >
        {label}
      </Typography>
    </Box>
  );
};

export default FootballFieldEndZone;
