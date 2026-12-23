import { Box, Paper, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import type { Team } from '../../types/domain';
import { TeamLink } from '../team/TeamLink';
import { TeamLogo } from '../team/TeamLogo';
import { formatNeutralSite } from '../../domain/utils/gameDisplay';

type MatchupGame = {
  label: string;
  weekPlayed: number;
  year: number;
  venue: string | null;
};

type MatchupTeam = {
  team: Team;
  rank: number;
  score?: number;
  winner?: boolean;
};

type MatchupHeaderBaseProps = {
  game: MatchupGame;
  away: MatchupTeam;
  home: MatchupTeam;
  neutral: boolean;
  onTeamClick: (name: string) => void;
};

type PreviewMatchupHeaderProps = MatchupHeaderBaseProps & {
  mode: 'preview';
  action?: ReactNode;
};

type ResultMatchupHeaderProps = MatchupHeaderBaseProps & {
  mode: 'result';
  overtime: number;
};

export type GameMatchupHeaderProps = PreviewMatchupHeaderProps | ResultMatchupHeaderProps;

type TeamIdentityProps = MatchupTeam & {
  side: 'away' | 'home';
  onTeamClick: (name: string) => void;
};

const TeamIdentity = ({ team, rank, score, winner, side, onTeamClick }: TeamIdentityProps) => {
  const isHome = side === 'home';
  const hasScore = score !== undefined;
  const identityColumns = hasScore ? '40px minmax(0, 1fr) auto' : '40px minmax(0, 1fr)';
  const homeColumns = hasScore ? 'auto minmax(0, 1fr) 40px' : 'minmax(0, 1fr) 40px';

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: identityColumns,
          sm: isHome ? homeColumns : identityColumns,
        },
        gridTemplateAreas: {
          xs: hasScore ? '"logo info score"' : '"logo info"',
          sm: isHome ? (hasScore ? '"score info logo"' : '"info logo"') : undefined,
        },
        alignItems: 'center',
        columnGap: { xs: 1, md: 1.5 },
        minWidth: 0,
      }}
    >
      <Box
        sx={{
          gridArea: 'logo',
          display: 'grid',
          placeItems: 'center',
          width: 40,
          height: 40,
          bgcolor: 'background.default',
          borderRadius: 1,
          '& img': { maxWidth: '85%', maxHeight: '85%', objectFit: 'contain' },
        }}
      >
        <TeamLogo name={team.name} size={34} />
      </Box>
      <Box sx={{ gridArea: 'info', minWidth: 0, textAlign: { xs: 'left', sm: isHome ? 'right' : 'left' } }}>
        <Stack
          direction="row"
          spacing={0.5}
          sx={{
            alignItems: 'baseline',
            justifyContent: { xs: 'flex-start', sm: isHome ? 'flex-end' : 'flex-start' },
            '& .MuiLink-root': {
              color: 'text.primary',
              fontSize: { xs: '1rem', md: '1.125rem' },
              fontWeight: winner ? 800 : 600,
              lineHeight: 1.2,
              minWidth: 0,
              overflowWrap: 'anywhere',
              textAlign: { xs: 'left', sm: isHome ? 'right' : 'left' },
              textDecoration: 'none',
              '&:hover': { textDecoration: 'underline' },
            },
          }}
        >
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, flexShrink: 0 }}>
            {rank > 0 ? `#${rank}` : 'NR'}
          </Typography>
          <TeamLink name={team.name} onTeamClick={onTeamClick} />
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
          {team.record} · OVR {team.rating}
        </Typography>
      </Box>
      {hasScore && (
        <Typography
          component="div"
          variant="h5"
          aria-label={`${team.name} score ${score}`}
          sx={{
            gridArea: 'score',
            minWidth: '2ch',
            textAlign: { xs: 'right', sm: isHome ? 'left' : 'right' },
            color: winner ? 'text.primary' : 'text.secondary',
            fontSize: { xs: '1.5rem', md: '2rem' },
            fontWeight: winner ? 800 : 600,
            lineHeight: 1,
          }}
        >
          {score}
        </Typography>
      )}
    </Box>
  );
};

export default function GameMatchupHeader(props: GameMatchupHeaderProps) {
  const { game, away, home, neutral, mode, onTeamClick } = props;
  const action = mode === 'preview' ? props.action : null;
  const venue = neutral
    ? formatNeutralSite(game.venue)
    : `${home.team.stadium} • ${home.team.city}, ${home.team.state}`;
  const status = mode === 'preview' ? 'Scheduled' : 'Final';
  const overtime = mode === 'result' && props.overtime > 0
    ? ` · ${props.overtime > 1 ? props.overtime : ''}OT`
    : '';
  const teamColumns = 'repeat(2, minmax(0, 1fr))';

  return (
    <Paper component="header" variant="outlined" sx={{ overflow: 'hidden' }}>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          gap: { xs: 0.5, sm: 1 },
          px: { xs: 1.5, sm: 1.75 },
          py: 0.875,
          bgcolor: 'background.default',
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Stack direction="row" spacing={1} sx={{ alignItems: 'baseline', minWidth: 0 }}>
          <Typography
            variant="overline"
            color="text.secondary"
            sx={{ flexShrink: 0, fontWeight: 600, lineHeight: 1.2 }}
          >
            {status}{overtime}
          </Typography>
          {game.label && (
            <Typography component="h1" variant="subtitle1" sx={{ lineHeight: 1.2, fontWeight: 600 }}>
              {game.label}
            </Typography>
          )}
        </Stack>
        <Typography variant="caption" color="text.secondary">
          Week {game.weekPlayed} · {game.year} · {venue}
        </Typography>
      </Box>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            sm: action ? 'minmax(0, 1fr) 136px minmax(0, 1fr)' : teamColumns,
            md: action ? 'minmax(0, 1fr) 160px minmax(0, 1fr)' : teamColumns,
          },
          gridTemplateAreas: {
            xs: action ? '"away" "home" "action"' : '"away" "home"',
            sm: action ? '"away action home"' : '"away home"',
          },
          alignItems: 'stretch',
        }}
      >
        <Box sx={{ gridArea: 'away', display: 'grid', alignItems: 'center', px: { xs: 1.5, sm: 1.75 }, py: 1.25 }}>
          <TeamIdentity {...away} side="away" onTeamClick={onTeamClick} />
        </Box>
        <Box
          sx={theme => ({
            gridArea: 'home',
            display: 'grid',
            alignItems: 'center',
            px: { xs: 1.5, sm: 1.75 },
            py: 1.25,
            borderTop: { xs: `1px solid ${theme.palette.divider}`, sm: 0 },
            borderLeft: { sm: action ? 0 : `1px solid ${theme.palette.divider}` },
          })}
        >
          <TeamIdentity {...home} side="home" onTeamClick={onTeamClick} />
        </Box>
        {action && (
          <Box
            sx={{
              gridArea: 'action',
              alignSelf: 'center',
              px: { xs: 1.5, sm: 0 },
              pb: { xs: 1.25, sm: 0 },
            }}
          >
            {action}
          </Box>
        )}
      </Box>
    </Paper>
  );
}
