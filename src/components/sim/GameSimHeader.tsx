import { Box, Paper, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { getVersionedStaticAssetUrl } from '../../constants/staticAssets';
import type { SimMatchup } from '../../types/game';
import { TeamLogo } from '../team/TeamLogo';

type GameSimHeaderProps = {
  matchup: SimMatchup;
  isComplete: boolean;
  closeAction?: ReactNode;
};

const wideScoreboard = '@container (min-width: 37rem)';

const formatClock = (totalSeconds: number) => {
  const minutes = Math.max(0, Math.floor(totalSeconds / 60));
  const seconds = Math.max(0, totalSeconds % 60);
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};

const TimeoutMarks = ({ remaining }: { remaining: number }) => (
  <Box
    component="span"
    role="img"
    aria-label={`${remaining} timeouts remaining`}
    sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.4 }}
  >
    <Box component="span" aria-hidden="true">TO</Box>
    {Array.from({ length: 3 }, (_, index) => (
      <Box
        component="span"
        key={index}
        sx={{
          width: 5,
          height: 5,
          border: '1px solid',
          borderColor: index < remaining ? 'primary.main' : 'text.secondary',
          bgcolor: index < remaining ? 'primary.main' : 'transparent',
          borderRadius: '50%',
        }}
      />
    ))}
  </Box>
);

const TeamScore = ({
  team,
  score,
  possession,
  timeouts,
  side,
}: {
  team: SimMatchup['awayTeam'];
  score: number;
  possession: boolean;
  timeouts: number | null;
  side: 'away' | 'home';
}) => {
  const home = side === 'home';
  return (
    <Box role="group" aria-label={`${team.name}, ${side} team`} sx={{
      gridArea: side,
      display: 'grid',
      gridTemplateColumns: home ? 'auto minmax(0, 1fr)' : 'minmax(0, 1fr) auto',
      gridTemplateAreas: home ? '"identity identity" "score detail"' : '"identity identity" "detail score"',
      gridTemplateRows: '2rem 2.75rem',
      alignItems: 'center',
      gap: 0.5,
      minWidth: 0,
      p: 1,
      borderInlineStart: home ? '1px solid' : 0,
      borderColor: 'divider',
      [wideScoreboard]: {
        gridTemplateAreas: home ? '"score identity" "score detail"' : '"identity score" "detail score"',
        gridTemplateRows: '1.5rem 1.375rem',
        columnGap: 0.75,
        borderInlineStart: 0,
        px: 1,
        py: 0.75,
      },
    }}>
      <Box sx={{
        gridArea: 'identity',
        display: 'flex',
        flexDirection: home ? 'row-reverse' : 'row',
        alignItems: 'center',
        gap: 0.75,
        [wideScoreboard]: { gap: 1 },
      }}>
        <Box sx={{
          width: '1.75rem',
          height: '1.75rem',
          flexShrink: 0,
          '& img': { display: 'block', width: '100%', height: '100%', objectFit: 'contain' },
        }}>
          <TeamLogo name={team.name} size={32} />
        </Box>
        <Typography component="span" title={team.name} sx={{
          color: 'text.primary',
          textAlign: home ? 'right' : 'left',
          fontSize: { xs: '0.8125rem', sm: '0.9375rem' },
          fontWeight: 700,
          lineHeight: 1.12,
          minWidth: 0,
          overflow: 'hidden',
          display: '-webkit-box',
          WebkitBoxOrient: 'vertical',
          WebkitLineClamp: 2,
          overflowWrap: 'anywhere',
          [wideScoreboard]: { WebkitLineClamp: 1 },
        }}>
          {team.ranking > 0 && team.ranking <= 25 && (
            <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.85em', fontWeight: 600 }}>
              #{team.ranking}{' '}
            </Box>
          )}
          {team.name}
        </Typography>
      </Box>
      <Box sx={{
        gridArea: 'detail',
        display: 'flex',
        flexDirection: 'column',
        alignItems: home ? 'flex-end' : 'flex-start',
        justifyContent: 'center',
        color: 'text.secondary',
        fontSize: '0.6875rem',
        lineHeight: 1.25,
        whiteSpace: 'nowrap',
        [wideScoreboard]: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: home ? 'flex-end' : 'flex-start',
          paddingInlineStart: home ? 0 : '2.25rem',
          paddingInlineEnd: home ? '2.25rem' : 0,
          gap: 1,
          fontSize: '0.75rem',
        },
      }}>
        <Box component="span">{team.record}</Box>
        {timeouts !== null && <TimeoutMarks remaining={timeouts} />}
      </Box>
      <Box sx={{
        gridArea: 'score',
        display: 'grid',
        gridTemplateRows: '1.5rem 1.25rem',
        justifyItems: 'center',
        alignContent: 'center',
        minWidth: '3rem',
        [wideScoreboard]: { gridTemplateRows: '1.875rem 1.25rem' },
      }}>
        <Typography component="span" role="status" aria-label={`${team.name} score`} sx={{
          fontSize: '1.5rem',
          fontWeight: 700,
          lineHeight: 1,
          fontVariantNumeric: 'tabular-nums',
          [wideScoreboard]: { fontSize: '1.875rem' },
        }}>
          {score}
        </Typography>
        {possession && (
          <Box
            component="img"
            src={getVersionedStaticAssetUrl('/logos/football.webp')}
            alt="Possession"
            sx={{ display: 'block', width: '1.25rem', height: '1.25rem', objectFit: 'contain' }}
          />
        )}
      </Box>
    </Box>
  );
};

const GameSimHeader = ({ matchup, isComplete, closeAction }: GameSimHeaderProps) => {
  const period = matchup.inOvertime
    ? matchup.overtimeCount > 1 ? `${matchup.overtimeCount}OT` : 'OT'
    : `Q${matchup.quarter}`;
  const clock = !isComplete && !matchup.inOvertime ? formatClock(matchup.clockSecondsLeft) : null;
  const showTimeouts = !isComplete && !matchup.inOvertime;

  return (
    <Paper component="header" aria-label="Live scoreboard" variant="outlined" sx={{
      flexShrink: 0,
      width: '100%',
      maxWidth: { xs: '42rem', lg: 'none' },
      alignSelf: 'center',
      overflow: 'hidden',
      containerType: 'inline-size',
      borderWidth: { lg: '0 0 1px' },
      borderRadius: { lg: 0 },
    }}>
      <Box sx={{
        display: 'grid',
        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
        gridTemplateAreas: '"clock clock" "away home"',
        alignItems: 'stretch',
        [wideScoreboard]: {
          gridTemplateColumns: closeAction
            ? 'minmax(0, 1fr) 4.5rem minmax(0, 1fr) 2.75rem'
            : 'minmax(0, 1fr) 4.5rem minmax(0, 1fr)',
          gridTemplateAreas: closeAction ? '"away clock home close"' : '"away clock home"',
        },
      }}>
        <Box sx={{
          gridArea: 'clock',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 0.75,
          minHeight: 40,
          px: 5.5,
          bgcolor: 'background.default',
          borderBottom: '1px solid',
          borderColor: 'divider',
          fontVariantNumeric: 'tabular-nums',
          [wideScoreboard]: {
            flexDirection: 'column',
            gap: 0.25,
            px: 0.75,
            borderBottom: 0,
            borderInline: '1px solid',
            borderColor: 'divider',
          },
        }}>
          <Typography component="span" variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
            {isComplete ? 'Final' : period}
          </Typography>
          {clock && (
            <Typography component="span" sx={{ fontWeight: 700, fontSize: '1rem', lineHeight: 1.15 }}>
              {clock}
            </Typography>
          )}
        </Box>
        <TeamScore
          team={matchup.awayTeam}
          score={matchup.awayScore}
          possession={!isComplete && matchup.isAwayOnOffense}
          timeouts={showTimeouts ? matchup.awayTimeoutsRemaining : null}
          side="away"
        />
        <TeamScore
          team={matchup.homeTeam}
          score={matchup.homeScore}
          possession={!isComplete && !matchup.isAwayOnOffense}
          timeouts={showTimeouts ? matchup.homeTimeoutsRemaining : null}
          side="home"
        />
        {closeAction && (
          <Box sx={{
            gridArea: 'clock',
            alignSelf: 'center',
            justifySelf: 'end',
            mr: 0.375,
            zIndex: 1,
            [wideScoreboard]: { gridArea: 'close' },
          }}>
            {closeAction}
          </Box>
        )}
      </Box>
    </Paper>
  );
};

export default GameSimHeader;
