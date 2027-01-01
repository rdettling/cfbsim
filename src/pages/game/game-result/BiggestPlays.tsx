import { Box, Stack, Typography } from '@mui/material';
import { formatPlayTiming } from '../../../components/game/DriveSummary';
import type { rankBiggestPlays } from '../../../domain/league/utils/winProbabilitySwings';

type BiggestPlaysProps = {
  plays: ReturnType<typeof rankBiggestPlays>;
  teamA: string;
  teamB: string;
  onHoverPlay: (index: number | null) => void;
  onFocusPlay: (index: number | null) => void;
};

export const BiggestPlays = ({ plays, teamA, teamB, onHoverPlay, onFocusPlay }: BiggestPlaysProps) => (
  <Box component="section" aria-label="Biggest Plays">
    <Typography component="h2" variant="subtitle2">Biggest Plays</Typography>
    <Box
      component="ol"
      role="list"
      sx={{
        listStyle: 'none',
        m: 0,
        p: 0,
        '& > li + li': { borderTop: 1, borderColor: 'divider' },
      }}
    >
      {plays.map(({ playNumber, play, changeA }) => {
        const team = changeA > 0 ? teamA : teamB;
        const change = Math.abs(changeA) * 100;
        const label = change < 0.05 ? '<0.1' : `+${change.toFixed(1)}`;
        return (
          <Box
            component="li"
            key={playNumber}
            tabIndex={0}
            onPointerEnter={event => {
              if (event.pointerType !== 'touch') onHoverPlay(playNumber);
            }}
            onPointerLeave={event => {
              if (event.pointerType !== 'touch') onHoverPlay(null);
            }}
            onFocus={() => onFocusPlay(playNumber)}
            onBlur={() => onFocusPlay(null)}
            sx={{
              py: 0.5,
              '&:hover, &:focus-visible': { bgcolor: 'action.hover' },
              '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 },
            }}
          >
            <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between' }}>
              <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
                {formatPlayTiming(play.timing)}
              </Typography>
              <Typography variant="caption" sx={{ fontWeight: 700, textAlign: 'right' }}>
                {team} {label} pp
              </Typography>
            </Stack>
            <Typography variant="body2">{play.text}</Typography>
          </Box>
        );
      })}
    </Box>
  </Box>
);
