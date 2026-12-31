import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { ROUTES } from '../../constants/routes';

const firstSeason = [
  ['Choose your program', 'Pick a starting season and decide how conferences and the postseason will work.'],
  ['Play through the season', 'Set your schedule, call plays in Live Sim, or simulate whole weeks.'],
  ['Build the next roster', 'Recruit prospects, develop your players, and make roster cuts.'],
];

export const WelcomeHome = () => (
  <Paper variant="outlined" sx={{
    minHeight: 0, overflowY: { lg: 'auto' },
    display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.45fr) minmax(0, 1fr)' },
  }}>
    <Stack spacing={2.5} sx={{
      p: { xs: 2.5, sm: 4, lg: 6 }, justifyContent: 'center', alignItems: 'flex-start',
    }}>
      <Box>
        <Typography component="h1" variant="h3" sx={{ fontSize: { xs: '2rem', sm: '2.75rem', lg: '3.15rem' }, lineHeight: 1.08 }}>
          Build your college football dynasty
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 1.75, maxWidth: 480 }}>
          Take over a program and shape its future, from the first kickoff to the next recruiting class.
        </Typography>
      </Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ alignItems: { xs: 'flex-start', sm: 'center' } }}>
        <Button component={RouterLink} to={ROUTES.NEW_LEAGUE} variant="contained" size="large" endIcon={<ArrowForwardIcon />}>
          Create a dynasty
        </Button>
        <Button component={RouterLink} to={ROUTES.HOW_TO_PLAY}>Read the first-season guide</Button>
      </Stack>
      <Typography variant="caption" color="text.secondary">Your dynasty is saved in this browser.</Typography>
    </Stack>
    <Box component="section" aria-labelledby="first-season-heading" sx={{
      p: { xs: 2.5, sm: 4, lg: 5 }, bgcolor: 'background.default',
      borderStyle: 'solid', borderColor: 'divider',
      borderWidth: { xs: '1px 0 0', md: '0 0 0 1px' },
    }}>
      <Typography component="h2" variant="h6" id="first-season-heading">Your first season</Typography>
      <Stack component="ol" spacing={1.75} sx={{
        pl: 2.25, mt: 2, mb: 0,
        '& > li + li': { pt: 1.75, borderTop: '1px solid', borderColor: 'divider' },
      }}>
        {firstSeason.map(([title, text]) => (
          <li key={title}>
            <Typography component="h3" variant="subtitle2">{title}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{text}</Typography>
          </li>
        ))}
      </Stack>
    </Box>
  </Paper>
);
