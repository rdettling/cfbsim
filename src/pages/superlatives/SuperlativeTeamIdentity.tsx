import { Stack, Typography } from '@mui/material';
import { TeamLink } from '../../components/team/TeamLink';
import { TeamLogo } from '../../components/team/TeamLogo';
import type { SuperlativeTeam } from '../../domain/league/loaders/superlatives';

export const SuperlativeTeamIdentity = ({
  team,
  onTeamClick,
}: {
  team: SuperlativeTeam;
  onTeamClick: (name: string) => void;
}) => (
  <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0 }}>
    <TeamLogo name={team.name} size={28} />
    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'baseline', minWidth: 0 }}>
      {team.rank > 0 && team.rank <= 25 && (
        <Typography component="span" variant="body2" sx={{ fontWeight: 700 }}>
          #{team.rank}
        </Typography>
      )}
      <TeamLink name={team.name} onTeamClick={onTeamClick} />
    </Stack>
  </Stack>
);
