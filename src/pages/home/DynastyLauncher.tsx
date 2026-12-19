import { Box, Button, Divider, Paper, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { TeamLogo } from '../../components/team/TeamLogo';
import { ROUTES } from '../../constants/routes';
import { getOffseasonYear, getStageDefinition, getStageRoute, isPreseasonStage } from '../../constants/stages';
import type { LeagueStage } from '../../types/domain';
import type { HomeData } from '../../types/league';
import { HomeContext } from './HomeContext';

export const getHomeStatusLabel = (
  currentYear: number,
  stage: LeagueStage,
  currentWeek: number,
) => {
  if (stage === 'season') return `${currentYear} Season · Week ${currentWeek}`;
  const label = getStageDefinition(stage).label;
  if (isPreseasonStage(stage)) return `${currentYear} Preseason · ${label}`;
  return `${getOffseasonYear(stage, currentYear)} Offseason · ${label}`;
};

export const formatHomeRank = (ranking: number) =>
  ranking > 0 ? `#${ranking}` : 'Unranked';

export const DynastyLauncher = ({ data }: { data: Extract<HomeData, { program: object }> }) => {
  const { info, program, games } = data;

  return (
    <Paper component="section" aria-labelledby="saved-dynasty-heading" variant="outlined" sx={{
      minWidth: 0, minHeight: 0, overflowY: { lg: 'auto' },
      p: { xs: 2, sm: 3 }, borderLeftWidth: 3,
      borderLeftColor: program.colorPrimary || 'primary.main',
    }}>
      <Typography component="h1" variant="h6" id="saved-dynasty-heading">Your dynasty</Typography>
      <Divider sx={{ mt: 1.25, mb: 2 }} />
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}
        sx={{ alignItems: { xs: 'flex-start', sm: 'center' }, justifyContent: 'space-between' }}>
        <Stack direction="row" spacing={1.75} sx={{ alignItems: 'center', minWidth: 0 }}>
          <Box sx={{ flexShrink: 0 }}><TeamLogo name={program.name} size={64} /></Box>
          <Box>
            <Typography component="h2" variant="h4"
              sx={{ fontSize: { xs: '1.6rem', sm: '2.125rem' }, overflowWrap: 'anywhere' }}>
              {program.name}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {program.conference} · {getHomeStatusLabel(info.currentYear, info.stage, info.currentWeek)}
            </Typography>
          </Box>
        </Stack>
        <Button component={RouterLink} to={getStageRoute(info.stage)} variant="contained" sx={{ flexShrink: 0 }}>
          Continue dynasty
        </Button>
      </Stack>
      <Box component="dl" sx={{
        display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1.5,
        mx: 0, my: 2.5, px: 1.5, py: 1.25, bgcolor: 'background.default', borderRadius: 1,
      }}>
        {[
          ['Record', program.record],
          ['National rank', formatHomeRank(program.ranking)],
          ['Team rating', program.rating],
        ].map(([label, value]) => (
          <Box key={label}>
            <Typography component="dt" variant="caption" color="text.secondary">{label}</Typography>
            <Typography component="dd" variant="h6" sx={{ m: 0 }}>{value}</Typography>
          </Box>
        ))}
      </Box>
      <HomeContext games={games} stage={info.stage} />
    </Paper>
  );
};

export const StartNewDynasty = () => (
  <Paper component="section" variant="outlined" aria-labelledby="start-new-heading" sx={{
    minWidth: 0, minHeight: 0, overflowY: { lg: 'auto' }, p: { xs: 2, sm: 3 },
  }}>
    <Typography component="h2" variant="h6" id="start-new-heading">Start a new dynasty</Typography>
    <Divider sx={{ mt: 1.25, mb: 2 }} />
    <Typography variant="body2" color="text.secondary">
      Choose a different program, starting season, or set of league rules.
    </Typography>
    <Divider sx={{ my: 2 }} />
    <Typography variant="body2" color="text.secondary">
      Creating a new dynasty replaces your current save in this browser.
    </Typography>
    <Button component={RouterLink} to={ROUTES.NEW_LEAGUE} variant="outlined" sx={{ mt: 1.5 }}>
      Start new dynasty
    </Button>
  </Paper>
);
