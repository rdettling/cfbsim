import { useId, type ReactNode } from 'react';
import {
  Box,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Typography,
} from '@mui/material';
import type { Team } from '../../types/domain';
import { ConferenceLogo, TeamLogo } from './TeamLogo';

type TeamHeaderProps = {
  team: Team;
  metrics?: Pick<Team, 'record' | 'prestige'> & {
    rating: number | null;
    ranking?: number;
    conference?: string;
  };
  teamSelector?: {
    teams: string[];
    onChange: (name: string) => void;
  };
  controls?: ReactNode;
};

export const TeamHeader = ({
  team,
  metrics,
  teamSelector,
  controls,
}: TeamHeaderProps) => {
  const teamSelectLabelId = useId();
  const conferenceName = metrics?.conference ?? team.confName;
  const displayedMetrics = metrics ?? team;
  const ranking = metrics?.ranking ?? team.ranking;
  const prestige = Math.min(Math.max(displayedMetrics.prestige, 0), 7);
  const hasControls = Boolean(teamSelector || controls);
  const inlineMetrics = hasControls ? 'lg' : 'sm';

  return (
    <Paper
      component="header"
      elevation={0}
      variant="outlined"
      sx={{
        mb: 1.5,
        px: { xs: 1.5, sm: 2 },
        py: 1.5,
        borderLeft: '3px solid',
        borderLeftColor: team.colorPrimary || 'primary.main',
        flexShrink: 0,
      }}
    >
      <Stack
        direction={{ xs: 'column', lg: 'row' }}
        spacing={{ xs: 1.5, lg: 2 }}
        sx={{
          alignItems: { xs: 'stretch', lg: 'center' },
        }}
      >
        <Stack
          direction={{ xs: 'column', [inlineMetrics]: 'row' }}
          spacing={{ xs: 1.25, [inlineMetrics]: 2 }}
          sx={{
            alignItems: { xs: 'stretch', [inlineMetrics]: 'center' },
            justifyContent: 'space-between',
            flex: 1,
            minWidth: 0,
          }}
        >
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', minWidth: 0 }}>
            <Box
              sx={{
                width: { xs: 48, sm: 60 },
                height: { xs: 48, sm: 60 },
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
                bgcolor: 'background.default',
                borderRadius: 1,
                '& img': { maxWidth: '78%', maxHeight: '78%', objectFit: 'contain' },
              }}
            >
              <TeamLogo name={team.name} size={48} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography
                component="h1"
                variant="h4"
                sx={{
                  fontSize: { xs: '1.4rem', sm: '1.7rem' },
                  fontWeight: 600,
                  lineHeight: 1.15,
                  overflowWrap: 'anywhere',
                }}
              >
                {ranking > 0 && `#${ranking} `}
                {team.name} {team.mascot}
              </Typography>
              {conferenceName && (
                <Stack
                  direction="row"
                  spacing={0.75}
                  sx={{ alignItems: 'center', color: 'text.secondary', mt: 0.5 }}
                >
                  {conferenceName !== 'Independent' && (
                    <ConferenceLogo name={conferenceName} size={18} />
                  )}
                  <Typography variant="body2">{conferenceName}</Typography>
                </Stack>
              )}
            </Box>
          </Stack>

          <Box
            component="dl"
            sx={{
              display: 'grid',
              gridAutoFlow: 'column',
              gridAutoColumns: { xs: 'minmax(0, 1fr)', [inlineMetrics]: 'minmax(76px, auto)' },
              flexShrink: 0,
              m: 0,
              pt: { xs: 1, [inlineMetrics]: 0 },
              borderTop: { xs: 1, [inlineMetrics]: 0 },
              borderColor: 'divider',
              '& > div': {
                px: { xs: 1, [inlineMetrics]: 1.75 },
                borderLeft: 1,
                borderColor: 'divider',
              },
              '& > div:first-of-type': { pl: 0, borderLeft: 0 },
              '& > div:last-of-type': { pr: 0 },
            }}
          >
            <TeamHeaderMetric label="Record" value={displayedMetrics.record} />
            {displayedMetrics.rating !== null && (
              <TeamHeaderMetric label="Rating" value={displayedMetrics.rating} />
            )}
            <TeamHeaderMetric label="Prestige" value={`${prestige}/7`} />
          </Box>
        </Stack>

        {hasControls && (
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1}
            sx={{
              alignItems: { xs: 'stretch', sm: 'center' },
              flexShrink: 0,
              '& > *': {
                width: { xs: '100%', sm: 'auto' },
              },
            }}
          >
            {teamSelector && (
              <FormControl size="small" sx={{ minWidth: { sm: 220 } }}>
                <InputLabel id={teamSelectLabelId}>Team</InputLabel>
                <Select
                  labelId={teamSelectLabelId}
                  value={team.name}
                  onChange={(event) => teamSelector.onChange(event.target.value as string)}
                  label="Team"
                >
                  {teamSelector.teams.map((name) => (
                    <MenuItem key={name} value={name}>
                      {name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
            {controls}
          </Stack>
        )}
      </Stack>
    </Paper>
  );
};

const TeamHeaderMetric = ({ label, value }: { label: string; value: string | number }) => (
  <Box>
    <Typography component="dt" variant="caption" color="text.secondary">
      {label}
    </Typography>
    <Typography
      component="dd"
      variant="subtitle1"
      sx={{ m: 0, fontSize: { sm: '1.125rem' }, fontWeight: 600, lineHeight: 1.35 }}
    >
      {value}
    </Typography>
  </Box>
);
