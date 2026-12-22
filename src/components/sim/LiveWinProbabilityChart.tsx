import { Box, Typography, useTheme } from '@mui/material';
import { darken, getContrastRatio, lighten } from '@mui/material/styles';
import { useId, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { getVersionedStaticAssetUrl } from '../../constants/staticAssets';
import { SECONDS_PER_QUARTER } from '../../domain/sim/clock';
import type { LiveWinProbabilityPoint } from './liveWinProbability';

type ChartTeam = { name: string; colorPrimary?: string };

type Props = {
  points: LiveWinProbabilityPoint[];
  team: ChartTeam;
  opponent: ChartTeam;
  focusIsTeamA: boolean;
  complete: boolean;
};

const LEFT = 47;
const RIGHT = 350;
const TOP = 8;
const BOTTOM = 90;
const MID = (TOP + BOTTOM) / 2;
const CHART_WIDTH = RIGHT - LEFT;
const REGULATION_SECONDS = 4 * SECONDS_PER_QUARTER;
const y = (probability: number) => BOTTOM - probability * (BOTTOM - TOP);

const displayedPercent = (probability: number, final: boolean) => {
  const rounded = Math.round(probability * 100);
  return final ? rounded : Math.min(99, Math.max(1, rounded));
};

const pointLabel = ({ clock }: LiveWinProbabilityPoint, index: number, final: boolean) => {
  if (final) return 'Final';
  if (index === 0) return 'Kickoff';
  if (clock.period === 'overtime') return `OT ${clock.round}`;
  const minutes = Math.floor(clock.secondsLeft / 60);
  const seconds = String(clock.secondsLeft % 60).padStart(2, '0');
  return `Q${clock.quarter} · ${minutes}:${seconds}`;
};

const LiveWinProbabilityChart = ({ points, team, opponent, focusIsTeamA, complete }: Props) => {
  const [inspected, setInspected] = useState<number | null>(null);
  const teamLeadClip = useId();
  const opponentLeadClip = useId();
  const theme = useTheme();
  if (points.length === 0) return null;
  const teamName = team.name;
  const opponentName = opponent.name;
  const plotColor = (primary: string | undefined, fallback: string) => {
    if (!primary || !/^#[\da-f]{6}$/i.test(primary)) return fallback;
    if (getContrastRatio(primary, theme.palette.background.paper) >= 3) return primary;
    return theme.palette.mode === 'dark' ? lighten(primary, 0.55) : darken(primary, 0.45);
  };
  const teamColor = plotColor(team.colorPrimary, theme.palette.primary.main);
  const opponentColor = plotColor(opponent.colorPrimary, theme.palette.text.secondary);
  const overtimeStart = points.findIndex(point => point.clock.period === 'overtime');
  const hasOvertime = overtimeStart >= 0;
  const regulationWidth = hasOvertime ? CHART_WIDTH * 0.76 : CHART_WIDTH;
  const coordinates = points.map(({ clock, probabilityA }, index) => {
    const probability = focusIsTeamA ? probabilityA : 1 - probabilityA;
    const x = clock.period === 'overtime'
      ? LEFT + regulationWidth + (CHART_WIDTH - regulationWidth)
        * (index - overtimeStart) / Math.max(1, points.length - 1 - overtimeStart)
      : LEFT + (clock.quarter - clock.secondsLeft / SECONDS_PER_QUARTER)
        * SECONDS_PER_QUARTER / REGULATION_SECONDS * regulationWidth;
    return { x, y: y(probability), probability };
  });
  const lastIndex = coordinates.length - 1;
  const linePoints = coordinates.map(point => `${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(' ');
  const leadArea = `${LEFT},${MID} ${linePoints} ${coordinates[lastIndex].x},${MID}`;
  const selectedIndex = Math.min(inspected ?? lastIndex, lastIndex);
  const selected = coordinates[selectedIndex];
  const selectedPoint = points[selectedIndex];
  const selectedFinal = complete && selectedIndex === lastIndex;
  const selectedPercent = displayedPercent(selected.probability, selectedFinal);
  const previousPercent = selectedIndex === 0
    ? selectedPercent
    : displayedPercent(coordinates[selectedIndex - 1].probability, false);
  const change = selectedPercent - previousPercent;
  const readout = `${teamName} ${selectedPercent}%, ${opponentName} ${100 - selectedPercent}%`;
  const label = [pointLabel(selectedPoint, selectedIndex, selectedFinal), selectedPoint.playHeader]
    .filter(Boolean).join(' · ');
  const teamScore = focusIsTeamA ? selectedPoint.scoreA : selectedPoint.scoreB;
  const opponentScore = focusIsTeamA ? selectedPoint.scoreB : selectedPoint.scoreA;
  const score = `${teamName} ${teamScore}–${opponentScore} ${opponentName}`;

  const inspectPointer = (event: PointerEvent<SVGSVGElement>) => {
    const transform = event.currentTarget.getScreenCTM();
    if (!transform) return;
    const cursor = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
    let nearest = 0;
    for (let index = 1; index <= lastIndex; index++) {
      const candidate = coordinates[index];
      const current = coordinates[nearest];
      const distance = Math.abs(candidate.x - cursor.x);
      const currentDistance = Math.abs(current.x - cursor.x);
      if (distance < currentDistance
        || (distance === currentDistance && Math.abs(candidate.y - cursor.y) <= Math.abs(current.y - cursor.y))) {
        nearest = index;
      }
    }
    setInspected(nearest);
  };

  const inspectKey = (event: KeyboardEvent<HTMLElement>) => {
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowDown':
        setInspected(Math.max(0, selectedIndex - 1));
        break;
      case 'ArrowRight':
      case 'ArrowUp':
        setInspected(Math.min(lastIndex, selectedIndex + 1));
        break;
      case 'Home':
        setInspected(0);
        break;
      case 'End':
        setInspected(lastIndex);
        break;
      case 'Escape':
        if (inspected !== null) {
          event.stopPropagation();
          setInspected(null);
        }
        return;
      default:
        return;
    }
    event.preventDefault();
  };

  return (
    <Box sx={{ px: 1.5, pt: 1.25, pb: 0.75 }}>
      <Typography component="h2" variant="subtitle2" sx={{ display: { xs: 'none', lg: 'block' } }}>
        Win probability
      </Typography>
      <Box
        role="slider"
        tabIndex={0}
        aria-label="Inspect win probability by play"
        aria-description={`The curve rises as ${teamName}'s win probability increases. The line is dashed when ${opponentName} leads in win probability.`}
        aria-valuemin={0}
        aria-valuemax={lastIndex}
        aria-valuenow={selectedIndex}
        aria-valuetext={`${label}. ${score}. ${selectedPoint.playText ?? 'Pregame estimate'}. ${readout}.${
          change === 0 ? '' : ` ${teamName} ${change > 0 ? 'up' : 'down'} ${Math.abs(change)} percentage ${Math.abs(change) === 1 ? 'point' : 'points'}.`
        }`}
        onFocus={() => setInspected(index => index ?? lastIndex)}
        onBlur={() => setInspected(null)}
        onKeyDown={inspectKey}
        sx={{
          mt: 0.5,
          borderRadius: 0.5,
          '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
        }}
      >
        <Box
          component="svg"
          aria-hidden="true"
          viewBox="0 0 356 112"
          onPointerMove={inspectPointer}
          onPointerDown={(event: PointerEvent<SVGSVGElement>) => {
            inspectPointer(event);
            if (event.pointerType !== 'mouse') event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerLeave={(event: PointerEvent<SVGSVGElement>) => {
            if (event.pointerType === 'mouse') setInspected(null);
          }}
          onPointerCancel={() => setInspected(null)}
          sx={{
            display: 'block',
            width: '100%',
            maxHeight: 134,
            cursor: 'crosshair',
            touchAction: 'pan-y',
            color: 'text.secondary',
            '& text': { fontSize: 9 },
            '& .grid': { stroke: theme => theme.palette.divider },
          }}
        >
          <defs>
            <clipPath id={teamLeadClip}>
              <rect width={356} height={MID} />
            </clipPath>
            <clipPath id={opponentLeadClip}>
              <rect y={MID} width={356} height={112 - MID} />
            </clipPath>
          </defs>
          <polygon points={leadArea} clipPath={`url(#${teamLeadClip})`} fill={teamColor} fillOpacity={0.17} />
          <polygon points={leadArea} clipPath={`url(#${opponentLeadClip})`} fill={opponentColor} fillOpacity={0.17} />
          {[1, 0.5, 0].map(probability => (
            <g key={probability}>
              <line className={probability === 0.5 ? undefined : 'grid'}
                x1={LEFT} x2={RIGHT} y1={y(probability)} y2={y(probability)}
                stroke="currentColor" strokeOpacity={probability === 0.5 ? 0.75 : undefined} />
              <text x={LEFT - 5} y={y(probability) + 3} textAnchor="end" fill="currentColor">
                {Math.max(probability, 1 - probability) * 100}%
              </text>
            </g>
          ))}
          <image href={getVersionedStaticAssetUrl(`/logos/teams/${teamName}.webp`)}
            x={0} y={TOP - 6} width={13} height={13} />
          <image href={getVersionedStaticAssetUrl(`/logos/teams/${opponentName}.webp`)}
            x={0} y={BOTTOM - 6} width={13} height={13} />
          {[0, 1, 2, 3, 4].map(quarter => (
            <g key={quarter}>
              <line className="grid" x1={LEFT + quarter * regulationWidth / 4} x2={LEFT + quarter * regulationWidth / 4}
                y1={TOP} y2={BOTTOM} />
              {quarter < 4 && (
                <text x={LEFT + (quarter + 0.5) * regulationWidth / 4} y={105} textAnchor="middle" fill="currentColor">
                  Q{quarter + 1}
                </text>
              )}
            </g>
          ))}
          {hasOvertime && <text x={(LEFT + regulationWidth + RIGHT) / 2} y={105} textAnchor="middle" fill="currentColor">OT</text>}
          <polyline
            points={linePoints}
            clipPath={`url(#${teamLeadClip})`}
            fill="none" stroke={teamColor} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round"
          />
          <polyline
            points={linePoints}
            clipPath={`url(#${opponentLeadClip})`}
            fill="none" stroke={opponentColor} strokeWidth={2} strokeLinejoin="round" strokeDasharray="4 2"
          />
          {inspected !== null && (
            <line x1={selected.x} x2={selected.x} y1={TOP} y2={BOTTOM} stroke="currentColor" strokeOpacity={0.45} />
          )}
          <circle
            cx={selected.x}
            cy={selected.y}
            r={inspected === null ? 3 : 4}
            fill={selected.probability >= 0.5 ? teamColor : opponentColor}
          />
        </Box>
        {inspected !== null && (
          <Box
            aria-hidden="true"
            sx={{
              mt: 0.5,
              px: 1,
              py: 0.6,
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 1,
              bgcolor: 'background.paper',
              pointerEvents: 'none',
            }}
          >
            <Typography component="span" variant="caption" color="text.secondary">{label}</Typography>
            <Typography component="div" variant="caption" sx={{ fontWeight: 600 }}>{score}</Typography>
            {selectedPoint.playText && (
              <Typography component="div" variant="caption">{selectedPoint.playText}</Typography>
            )}
            <Typography component="div" variant="caption" sx={{ fontWeight: 600 }}>
              <Box component="span" sx={{ borderLeft: '3px solid', borderColor: teamColor, pl: 0.5 }}>
                {teamName} {selectedPercent}%
              </Box>
              {change !== 0 && ` (${change > 0 ? '+' : ''}${change} pp)`}
              {' · '}
              <Box component="span" sx={{ borderLeft: '3px solid', borderColor: opponentColor, pl: 0.5 }}>
                {opponentName} {100 - selectedPercent}%
              </Box>
            </Typography>
          </Box>
        )}
      </Box>
    </Box>
  );
};

export default LiveWinProbabilityChart;
