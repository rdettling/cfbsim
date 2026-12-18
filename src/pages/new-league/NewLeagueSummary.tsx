import {
  Box,
  Divider,
  Stack,
  Typography,
} from '@mui/material';
import { TeamLogo } from '../../components/team/TeamLogo';
import type { PlayoffTeamCount } from '../../types/domain';
import type { AlignmentMode } from './types';

export const NewLeagueSummary = ({
  selectedYear,
  selectedTeam,
  alignmentMode,
  playoffTeams,
  playoffAutobids,
  topSeeds,
}: {
  selectedYear: string;
  selectedTeam: string | null;
  alignmentMode: AlignmentMode;
  playoffTeams: PlayoffTeamCount;
  playoffAutobids: number;
  topSeeds: boolean;
}) => {
  return (
    <Box>
      <Typography component="h2" variant="overline" sx={{ color: 'text.secondary' }}>
        Dynasty summary
      </Typography>
      <Typography component="h3" variant="h6">{selectedYear} Season</Typography>
      <Divider sx={{ my: 2 }} />
      <Typography variant="overline" sx={{ color: 'text.secondary' }}>
        Program
      </Typography>
      {selectedTeam ? (
        <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mt: 0.75 }}>
          <TeamLogo name={selectedTeam} size={42} />
          <Typography sx={{ fontWeight: 600 }}>{selectedTeam}</Typography>
        </Stack>
      ) : (
        <Typography sx={{ color: 'text.secondary', mt: 0.5 }}>Not selected</Typography>
      )}
      <Divider sx={{ my: 2 }} />
      <Typography variant="overline" sx={{ color: 'text.secondary' }}>
        Alignment
      </Typography>
      <Typography sx={{ fontWeight: 600 }}>
        {alignmentMode === 'historical' ? 'Era-accurate' : 'Custom'}
      </Typography>
      <Divider sx={{ my: 2 }} />
      <Typography variant="overline" sx={{ color: 'text.secondary' }}>
        Postseason
      </Typography>
      <Typography sx={{ fontWeight: 600 }}>{playoffTeams}-team playoff</Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {playoffTeams === 12
          ? `${playoffAutobids} autobids${topSeeds ? ' · champion top seeds' : ''}`
          : 'At-large selection'}
      </Typography>
    </Box>
  );
};
