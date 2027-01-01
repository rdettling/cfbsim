import { useState } from 'react';
import { Box, FormControl, InputLabel, MenuItem, Paper, Select, Stack, Typography } from '@mui/material';
import { describePlayoffRules } from '../../components/postseason/PlayoffRulesEditor';
import type { RealignmentPageData } from '../../types/pages';

export const AppliedSeasonSetup = ({ setup, userConference }: {
  setup: NonNullable<RealignmentPageData['applied']>;
  userConference: string;
}) => {
  const [selectedConference, setSelectedConference] = useState(userConference);
  const conference = setup.conferences.find(entry => entry.name === selectedConference) ?? setup.conferences[0];

  return (
    <Stack spacing={1.5} sx={{ minHeight: 0, flex: { lg: 1 } }}>
      <Typography component="h1" variant="h5">{setup.year} Season Setup</Typography>
      <Box sx={{ display: 'grid', gap: 1.5, alignItems: 'start', minHeight: 0, gridTemplateColumns: { lg: '1.2fr 1fr' } }}>
        <Paper component="section" variant="outlined" aria-labelledby="applied-alignment-heading"
          sx={{ p: 2, minHeight: 0, maxHeight: { lg: '100%' }, overflowY: { lg: 'auto' } }}>
          <Stack spacing={1}>
            <Typography id="applied-alignment-heading" component="h2" variant="h6">Conference Alignment</Typography>
            <Typography variant="body2" color="text.secondary">
              {setup.conferencePolicy === 'historical' ? 'Historical alignment' : 'Existing alignment preserved'}
            </Typography>
            <FormControl size="small" fullWidth>
              <InputLabel id="applied-conference-label">Conference</InputLabel>
              <Select labelId="applied-conference-label" label="Conference" value={conference.name}
                onChange={event => setSelectedConference(event.target.value)}>
                {setup.conferences.map(entry => <MenuItem key={entry.name} value={entry.name}>{entry.name}</MenuItem>)}
              </Select>
            </FormControl>
            <Typography variant="body2" color="text.secondary">
              {conference.teams.length} programs · {conference.games} conference games
            </Typography>
            <Box component="ul" sx={{ m: 0, pl: 2.75, columns: { sm: 2 } }}>
              {conference.teams.map(team => <Typography key={team} component="li" variant="body2">{team}</Typography>)}
            </Box>
          </Stack>
        </Paper>

        <Paper component="section" variant="outlined" aria-labelledby="applied-postseason-heading" sx={{ p: 2 }}>
          <Stack spacing={1}>
            <Typography id="applied-postseason-heading" component="h2" variant="h6">Postseason</Typography>
            <Typography variant="subtitle1">{setup.playoff.teams}-team playoff</Typography>
            <Typography variant="body2" color="text.secondary">{describePlayoffRules(setup.playoff)}</Typography>
          </Stack>
        </Paper>
      </Box>
    </Stack>
  );
};
