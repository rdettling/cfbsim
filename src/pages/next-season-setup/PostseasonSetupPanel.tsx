import { Box, FormControl, FormControlLabel, InputLabel, MenuItem, Paper, Select, Stack, Switch, Typography } from '@mui/material';
import type { NextSeasonConfiguration, NextSeasonPreview, PlayoffTeamCount, PostseasonFormatPolicy } from '../../types/domain';

interface PostseasonSetupPanelProps {
  configuration: NextSeasonConfiguration;
  historical: NextSeasonPreview['historicalPostseason'];
  sourceYear: number;
  previousPlayoffTeams: number | null;
  saving: boolean;
  onChange: (patch: Partial<NextSeasonConfiguration>) => void;
}

export const PostseasonSetupPanel = ({
  configuration,
  historical,
  sourceYear,
  previousPlayoffTeams,
  saving,
  onChange,
}: PostseasonSetupPanelProps) => {
  const custom = configuration.postseasonPolicy === 'custom';
  const effective = custom ? configuration : historical;
  const fieldChanged = previousPlayoffTeams !== null && previousPlayoffTeams !== effective.playoffTeams;

  return (
    <Paper
      component="section"
      aria-labelledby="postseason-setup-heading"
      variant="outlined"
      sx={{ p: { xs: 2, lg: 2.5 }, maxHeight: { lg: '100%' }, minWidth: 0, overflowY: { lg: 'auto' } }}
    >
      <Stack spacing={1.5}>
        <Typography id="postseason-setup-heading" component="h2" variant="h6">
          Postseason
        </Typography>

        <Box sx={{ p: 1.5, bgcolor: 'action.hover', borderRadius: 1 }} aria-live="polite">
          <Typography component="p" variant="subtitle1" sx={{ fontWeight: 700 }}>
            {effective.playoffTeams}-team playoff
          </Typography>
          {fieldChanged && (
            <Typography variant="body2" color="text.secondary">
              {previousPlayoffTeams} teams last season
            </Typography>
          )}
        </Box>

        <FormControl fullWidth size="small" disabled={saving}>
          <InputLabel id="postseason-format-label">Format</InputLabel>
          <Select<PostseasonFormatPolicy>
            labelId="postseason-format-label"
            label="Format"
            value={configuration.postseasonPolicy}
            onChange={event => onChange({ postseasonPolicy: event.target.value as PostseasonFormatPolicy })}
          >
            <MenuItem value="historical">Use {sourceYear} historical format</MenuItem>
            <MenuItem value="custom">Custom format</MenuItem>
          </Select>
        </FormControl>

        {custom && (
          <FormControl fullWidth size="small" disabled={saving}>
            <InputLabel id="playoff-teams-label">Playoff teams</InputLabel>
            <Select<PlayoffTeamCount>
              labelId="playoff-teams-label"
              label="Playoff teams"
              value={configuration.playoffTeams}
              onChange={event => onChange({ playoffTeams: Number(event.target.value) as PlayoffTeamCount })}
            >
              <MenuItem value={2}>2 teams</MenuItem>
              <MenuItem value={4}>4 teams</MenuItem>
              <MenuItem value={12}>12 teams</MenuItem>
            </Select>
          </FormControl>
        )}

        {effective.playoffTeams === 12 && (custom ? (
          <>
            <FormControl fullWidth size="small" disabled={saving}>
              <InputLabel id="playoff-autobids-label">Conference champion automatic bids</InputLabel>
              <Select<number>
                labelId="playoff-autobids-label"
                label="Conference champion automatic bids"
                value={configuration.playoffAutobids}
                onChange={event => onChange({ playoffAutobids: Number(event.target.value) })}
              >
                {Array.from({ length: 11 }, (_, autobids) => (
                  <MenuItem key={autobids} value={autobids}>{autobids}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControlLabel
              disabled={saving}
              control={(
                <Switch
                  checked={configuration.conferenceChampionsReceiveTopSeeds}
                  onChange={event => onChange({ conferenceChampionsReceiveTopSeeds: event.target.checked })}
                />
              )}
              label="Conference champions receive the top seeds"
            />
          </>
        ) : (
          <Box
            component="dl"
            sx={{
              m: 0,
              '& > div': {
                display: 'flex',
                justifyContent: 'space-between',
                gap: 2,
                py: 1,
                borderTop: 1,
                borderColor: 'divider',
              },
            }}
          >
            <Box>
              <Typography component="dt" variant="body2">Conference champion automatic bids</Typography>
              <Typography component="dd" variant="body2" sx={{ m: 0, fontWeight: 600 }}>
                {effective.playoffAutobids}
              </Typography>
            </Box>
            <Box>
              <Typography component="dt" variant="body2">Conference champions get top seeds</Typography>
              <Typography component="dd" variant="body2" sx={{ m: 0, fontWeight: 600 }}>
                {effective.conferenceChampionsReceiveTopSeeds ? 'Yes' : 'No'}
              </Typography>
            </Box>
          </Box>
        ))}
      </Stack>
    </Paper>
  );
};
