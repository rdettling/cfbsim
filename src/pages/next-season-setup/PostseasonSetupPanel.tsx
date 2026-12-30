import { describePlayoffRules, PlayoffRulesEditor } from '../../components/postseason/PlayoffRulesEditor';
import { Box, FormControl, InputLabel, MenuItem, Paper, Select, Stack, Typography } from '@mui/material';
import type { NextSeasonConfiguration, NextSeasonPreview, PostseasonFormatPolicy } from '../../types/domain';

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
  const effective = custom ? configuration.playoff : historical;
  const fieldChanged = previousPlayoffTeams !== null && previousPlayoffTeams !== effective.teams;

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
            {effective.teams}-team playoff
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
            onChange={event => {
              const postseasonPolicy = event.target.value as PostseasonFormatPolicy;
              onChange(postseasonPolicy === 'custom' ? { postseasonPolicy, playoff: historical } : { postseasonPolicy });
            }}
          >
            <MenuItem value="historical">Use {sourceYear} historical format</MenuItem>
            <MenuItem value="custom">Custom format</MenuItem>
          </Select>
        </FormControl>

        {custom ? (
          <PlayoffRulesEditor
            playoff={configuration.playoff}
            disabled={saving}
            onChange={playoff => onChange({ playoff })}
          />
        ) : (
          <Typography variant="body2" color="text.secondary">{describePlayoffRules(effective)}</Typography>
        )}
      </Stack>
    </Paper>
  );
};
