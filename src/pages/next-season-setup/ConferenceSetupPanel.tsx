import { Box, FormControl, InputLabel, MenuItem, Paper, Select, Stack, Typography } from '@mui/material';
import { ConferenceMove } from '../../components/team/ConferenceMove';
import { TeamLogo } from '../../components/team/TeamLogo';
import type { ConferenceChange, ConferenceStructurePolicy, Team } from '../../types/domain';

interface ConferenceSetupPanelProps {
  team: Team;
  changes: ConferenceChange[];
  policy: ConferenceStructurePolicy;
  sourceYear: number;
  saving: boolean;
  onChange: (policy: ConferenceStructurePolicy) => void;
}

export const ConferenceSetupPanel = ({
  team,
  changes,
  policy,
  sourceYear,
  saving,
  onChange,
}: ConferenceSetupPanelProps) => {
  const appliedChanges = policy === 'historical' ? changes : [];
  const teamChange = appliedChanges.find(change => change.teamName === team.name);
  const otherChanges = appliedChanges.filter(change => change.teamName !== team.name);
  const teamOutcome = teamChange ? team.name
    : `${team.name} stays ${team.conference === 'Independent' ? 'independent' : `in the ${team.conference}`}`;

  return (
    <Paper
      component="section"
      aria-labelledby="conference-setup-heading"
      variant="outlined"
      sx={{
        p: { xs: 2, lg: 2.5 },
        display: 'flex',
        flexDirection: 'column',
        maxHeight: { lg: '100%' },
        minHeight: 0,
        minWidth: 0,
        overflowY: { lg: 'auto' },
      }}
    >
      <Stack spacing={1.5} sx={{ flexShrink: 0 }}>
        <Typography id="conference-setup-heading" component="h2" variant="h6">
          Conferences
        </Typography>

        <Stack
          direction="row"
          spacing={1.25}
          sx={{ p: 1.5, bgcolor: 'action.hover', borderRadius: 1, alignItems: 'center' }}
          aria-live="polite"
        >
          <TeamLogo name={team.name} size={32} />
          <Typography component="p" variant="subtitle1" sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere', fontWeight: 700 }}>
            {teamOutcome}
          </Typography>
          {teamChange && <ConferenceMove {...teamChange} />}
        </Stack>

        <FormControl fullWidth size="small" disabled={saving}>
          <InputLabel id="conference-alignment-label">Alignment</InputLabel>
          <Select<ConferenceStructurePolicy>
            labelId="conference-alignment-label"
            label="Alignment"
            value={policy}
            onChange={event => onChange(event.target.value as ConferenceStructurePolicy)}
          >
            <MenuItem value="historical">Use {sourceYear} historical alignment</MenuItem>
            <MenuItem value="current">Keep current alignment</MenuItem>
          </Select>
        </FormControl>

        {appliedChanges.length === 0 && (
          <Typography variant="subtitle2">No league membership changes</Typography>
        )}
      </Stack>

      {otherChanges.length > 0 && (
        <Box
          component="ul"
          role="list"
          aria-label="League membership changes"
          tabIndex={0}
          sx={{
            m: 0,
            mt: 1.5,
            p: 0,
            listStyle: 'none',
            minHeight: { lg: 80 },
            maxHeight: { xs: 220, lg: 'none' },
            overflowY: 'auto',
            overscrollBehavior: { lg: 'contain' },
            borderTop: 1,
            borderColor: 'divider',
            '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
          }}
        >
          {otherChanges.map(change => (
            <Box
              component="li"
              key={change.teamName}
              sx={{
                display: 'grid',
                gridTemplateColumns: '36px minmax(0, 1fr) auto',
                columnGap: { xs: 1, sm: 1.5 },
                alignItems: 'center',
                py: 0.85,
                pr: 1,
                borderBottom: 1,
                borderColor: 'divider',
                '& > img': { width: '100%', objectFit: 'contain' },
              }}
            >
              <TeamLogo name={change.teamName} size={23} />
              <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
                {change.teamName}
              </Typography>
              <ConferenceMove {...change} />
            </Box>
          ))}
        </Box>
      )}
    </Paper>
  );
};
