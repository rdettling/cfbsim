import { Box, Button, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { TeamLogo } from '../../components/team/TeamLogo';
import { getStageDefinition, isPreseasonStage, OFFSEASON_FLOW_STAGE_IDS, PRESEASON_STAGE_IDS } from '../../constants/stages';
import type { LeagueStage, ScheduleGame } from '../../types/domain';
import type { HomeData } from '../../types/league';

const HomeGame = ({ game, current }: { game: ScheduleGame | null; current?: boolean }) => (
  <Box>
    <Typography component="h4" variant="subtitle2">{current ? 'This week' : 'Last week'}</Typography>
    {game?.opponent ? (
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mt: 0.75 }}>
        <TeamLogo name={game.opponent.name} size={30} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="body2">{game.location === 'Away' ? 'at' : 'vs.'} {game.opponent.name}</Typography>
          {game.score && <Typography variant="body2" color="text.secondary">{game.result} {game.score}</Typography>}
        </Box>
        <Button component={RouterLink} to={`/game/${game.id}`} size="small" sx={{ flexShrink: 0 }}>
          {game.score ? 'Game summary' : 'Game preview'}
        </Button>
      </Stack>
    ) : (
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
        {current ? 'No game scheduled this week.' : 'No game last week.'}
      </Typography>
    )}
  </Box>
);

export const HomeContext = ({ games, stage }: {
  games: Extract<HomeData, { program: object }>['games'];
  stage: LeagueStage;
}) => {
  const preseason = isPreseasonStage(stage);
  const steps = preseason ? PRESEASON_STAGE_IDS : OFFSEASON_FLOW_STAGE_IDS;
  return (
    <Box component="section" aria-labelledby="dynasty-context-heading">
      <Typography component="h3" variant="h6" id="dynasty-context-heading">
        {games ? 'Schedule' : preseason ? 'Preseason progress' : 'Offseason progress'}
      </Typography>
      {games ? (
        <Box sx={{
          display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
          gap: 1.25, mt: 1.25,
          '& > div': { p: 1.5, bgcolor: 'background.default', borderRadius: 1 },
        }}>
          <HomeGame game={games.current} current />
          <HomeGame game={games.last} />
        </Box>
      ) : (
        <Box component="ol" sx={{
          display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(4, minmax(0, 1fr))' },
          p: 0, mt: 1.25, mb: 0, listStyle: 'none', gap: 0.75,
        }}>
          {steps.map((step, index) => (
            <Typography component="li" variant="body2" key={step}
              aria-current={stage === step ? 'step' : undefined}
              sx={{
                px: 1, py: 0.75, bgcolor: 'background.default', borderRadius: 1, color: 'text.secondary',
                '&[aria-current="step"]': { fontWeight: 700, color: 'primary.main', bgcolor: 'action.selected' },
              }}>
              {index + 1}. {getStageDefinition(step).flowLabel}
            </Typography>
          ))}
        </Box>
      )}
    </Box>
  );
};
