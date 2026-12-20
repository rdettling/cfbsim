import { Box, Divider, Stack, Typography } from '@mui/material';
import { ConferenceMove } from '../../components/team/ConferenceMove';
import { TeamLogo } from '../../components/team/TeamLogo';
import type { ConferenceChange, PlayoffTeamCount } from '../../types/domain';
import type { AlignmentMode } from './types';

export const NewLeagueSummary = ({
  selectedYear,
  selectedTeam,
  selectedConference,
  games,
  alignmentMode,
  moves,
  manualTargets,
  playoffTeams,
  playoffAutobids,
  topSeeds,
}: {
  selectedYear: string;
  selectedTeam: string | null;
  selectedConference: string | null;
  games?: number;
  alignmentMode: AlignmentMode;
  moves: ConferenceChange[];
  manualTargets: Array<{ name: string; games: number }>;
  playoffTeams: PlayoffTeamCount;
  playoffAutobids: number;
  topSeeds: boolean;
}) => (
  <Stack spacing={1.5} divider={<Divider flexItem />}>
    <Box>
      <Typography component="h2" variant="h6">Dynasty summary</Typography>
      <Typography variant="body2" color="text.secondary">{selectedYear} season</Typography>
      {selectedTeam ? (
        <Stack direction="row" spacing={1.25} sx={{
          alignItems: 'center', mt: 1.25, '& > img': { width: 36, objectFit: 'contain', flexShrink: 0 },
        }}>
          <TeamLogo name={selectedTeam} size={32} />
          <Box>
            <Typography sx={{ fontWeight: 700 }}>{selectedTeam}</Typography>
            <Typography variant="body2" color="text.secondary">
              {selectedConference ?? 'Independent'}
              {games !== undefined && ` · ${games} conference ${games === 1 ? 'game' : 'games'}`}
            </Typography>
          </Box>
        </Stack>
      ) : (
        <Typography variant="body2" sx={{ mt: 1.25 }}>Choose a program</Typography>
      )}
    </Box>

    <Box>
      <Typography component="h3" variant="subtitle2">Postseason</Typography>
      <Typography variant="body2">{playoffTeams}-team playoff</Typography>
      <Typography variant="body2" color="text.secondary">
        {playoffTeams === 12
          ? `${playoffAutobids} automatic ${playoffAutobids === 1 ? 'bid' : 'bids'}${topSeeds ? ' · top four seeds to champions' : ''}`
          : 'At-large selection'}
      </Typography>
    </Box>

    <Box>
      <Typography component="h3" variant="subtitle2">Conference rules</Typography>
      <Typography variant="body2" color="text.secondary">
        {alignmentMode === 'historical' ? `${selectedYear} historical alignment` : 'Custom alignment'}
      </Typography>
      {moves.length > 0 && (
        <Stack component="ul" aria-label="Conference moves" sx={{ listStyle: 'none', p: 0, m: 0, mt: 0.75 }}>
          {moves.map(move => (
            <Stack component="li" direction="row" key={move.teamName} sx={{
              justifyContent: 'space-between', alignItems: 'center', gap: 0.75, py: 0.75,
              borderTop: '1px solid', borderColor: 'divider',
            }}>
              <Typography variant="body2" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>{move.teamName}</Typography>
              <ConferenceMove {...move} />
            </Stack>
          ))}
        </Stack>
      )}
      {manualTargets.length > 0 && (
        <Box component="ul" aria-label="Custom conference game counts" sx={{ listStyle: 'none', p: 0, m: 0, mt: 0.75 }}>
          {manualTargets.map(target => (
            <Typography component="li" key={target.name} variant="body2" sx={{ py: 0.75, borderTop: '1px solid', borderColor: 'divider' }}>
              {target.name} · {target.games} {target.games === 1 ? 'game' : 'games'} per team
            </Typography>
          ))}
        </Box>
      )}
    </Box>
  </Stack>
);
