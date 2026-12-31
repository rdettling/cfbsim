import { Link as RouterLink } from 'react-router-dom';
import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import {
  formatOvertime,
  type SuperlativesViewProps,
  formatFinalScore,
} from './presentation';
import { SuperlativeTeamIdentity } from './SuperlativeTeamIdentity';

export const SuperlativesMobileList = ({
  rows,
  label,
  onTeamClick,
}: SuperlativesViewProps) => (
  <Paper
    component="section"
    variant="outlined"
    aria-label={label}
    sx={{ display: { xs: 'block', md: 'none' }, overflow: 'hidden' }}
  >
    {rows.map(({ game, metric }, index) => {
      const overtime = formatOvertime(game.overtime);
      return (
        <Box
          component="article"
          key={game.gameId}
          sx={{
            p: 1.5,
            borderBottom: index === rows.length - 1 ? 0 : '1px solid',
            borderColor: 'divider',
          }}
        >
          <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
              Week {game.week} · {game.label}
            </Typography>
          </Stack>

          <Stack spacing={0.875} sx={{ mt: 1.25 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <SuperlativeTeamIdentity team={game.winner} onTeamClick={onTeamClick} />
              </Box>
              <Typography sx={{ fontWeight: 700 }}>{game.winner.score}</Typography>
            </Stack>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <SuperlativeTeamIdentity team={game.loser} onTeamClick={onTeamClick} />
              </Box>
              <Typography sx={{ fontWeight: 600 }}>{game.loser.score}</Typography>
            </Stack>
          </Stack>

          <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'center', mt: 1 }}>
            <Box sx={{ minWidth: 0 }}>{metric}</Box>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              Final {formatFinalScore(game)}{overtime ? ` · ${overtime}` : ''}
            </Typography>
            <Button component={RouterLink} to={`/game/${game.gameId}`} size="small">
              Summary
            </Button>
          </Stack>
        </Box>
      );
    })}
  </Paper>
);
