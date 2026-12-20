import { useState } from 'react';
import {
  Box,
  Button,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import UndoIcon from '@mui/icons-material/Undo';
import { TeamLogo } from '../../components/team/TeamLogo';
import type { CustomConferencePlan, PreviewData } from '../../types/domain';
import type { AlignmentMode } from './types';

export const AlignmentSection = ({
  preview,
  mode,
  plan,
  canUndo,
  selectedTeam,
  disabled,
  onModeChange,
  onPlanChange,
  onUndo,
  onReset,
}: {
  preview: PreviewData;
  mode: AlignmentMode;
  plan: CustomConferencePlan;
  canUndo: boolean;
  selectedTeam: string | null;
  disabled: boolean;
  onModeChange: (mode: AlignmentMode) => void;
  onPlanChange: (plan: CustomConferencePlan) => void;
  onUndo: () => void;
  onReset: () => void;
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ALL');
  const custom = mode === 'custom';
  const normalized = search.trim().toLocaleLowerCase();
  const filteredTeams = preview.teams.filter(team =>
    (!normalized || `${team.name} ${team.mascot}`.toLocaleLowerCase().includes(normalized)) &&
    (filter === 'ALL' || (plan.assignments[team.name] ?? 'Independent') === filter),
  );
  const counts = new Map<string, number>();
  for (const value of Object.values(plan.assignments)) {
    const name = value ?? 'Independent';
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const groups = [...preview.conferences.map(conference => conference.name), 'Independent'];

  return (
    <Stack sx={{ height: '100%', minHeight: 0 }}>
      <Box sx={{ flexShrink: 0 }}>
        <Box sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'repeat(2, minmax(0, 1fr))',
            sm: '140px minmax(0, 1fr) 150px',
            md: `140px minmax(0, 1fr) 150px${custom ? ' auto' : ''}`,
          },
          alignItems: 'center', gap: 1, mb: 1.25,
        }}>
          <FormControl size="small" sx={{ gridColumn: { xs: '1 / -1', sm: 'auto' } }}>
            <InputLabel id="alignment-mode-label">Alignment</InputLabel>
            <Select
              labelId="alignment-mode-label"
              label="Alignment"
              value={mode}
              disabled={disabled}
              onChange={event => onModeChange(event.target.value as AlignmentMode)}
            >
              <MenuItem value="historical">Era-accurate</MenuItem>
              <MenuItem value="custom">Custom</MenuItem>
            </Select>
          </FormControl>
          <TextField
            size="small"
            label="Search teams"
            value={search}
            disabled={disabled}
            onChange={event => setSearch(event.target.value)}
          />
          <FormControl size="small">
            <InputLabel id="alignment-filter-label">Conference</InputLabel>
            <Select
              labelId="alignment-filter-label"
              value={filter}
              disabled={disabled}
              label="Conference"
              onChange={event => setFilter(event.target.value)}
            >
              <MenuItem value="ALL">All teams</MenuItem>
              {groups.map(name => (
                <MenuItem key={name} value={name}>{name} ({counts.get(name) ?? 0})</MenuItem>
              ))}
            </Select>
          </FormControl>
          {custom && (
            <Stack direction="row" spacing={0.5} sx={{ justifyContent: 'flex-end', gridColumn: { xs: '1 / -1', md: 'auto' } }}>
              <Button size="small" startIcon={<UndoIcon />} disabled={disabled || !canUndo} onClick={onUndo}>Undo</Button>
              <Button size="small" disabled={disabled || !canUndo} onClick={onReset}>Reset</Button>
            </Stack>
          )}
        </Box>
      </Box>

      <Box role="region" aria-label="Conference membership" tabIndex={0} sx={{
        flex: 1, minHeight: 0, overflowY: 'auto', scrollbarGutter: 'stable',
        borderTop: '1px solid', borderColor: 'divider',
        '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 },
      }}>
        {filteredTeams.map(team => {
          const assignment = plan.assignments[team.name] ?? 'Independent';
          const previous = team.conferenceName ?? 'Independent';
          return (
            <Box key={team.name} sx={{
              display: 'grid', gridTemplateColumns: '30px minmax(0, 1fr) minmax(92px, 0.65fr)',
              columnGap: 1, alignItems: 'center', px: 1, py: 0.75,
              minHeight: 44, borderBottom: '1px solid', borderColor: 'divider',
              bgcolor: team.name === selectedTeam ? 'action.selected' : 'background.paper',
              '& > img': { width: '100%', objectFit: 'contain' },
            }}>
              <TeamLogo name={team.name} size={24} />
              <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{team.name}</Typography>
                {custom && previous !== assignment && (
                  <Typography variant="caption" color="text.secondary">From {previous}</Typography>
                )}
              </Box>
              {custom ? (
                <Select
                  size="small"
                  value={assignment}
                  SelectDisplayProps={{ 'aria-label': `Conference for ${team.name}` }}
                  disabled={disabled}
                  onChange={event => {
                    const value = event.target.value;
                    onPlanChange({
                      ...plan,
                      assignments: { ...plan.assignments, [team.name]: value === 'Independent' ? null : value },
                    });
                  }}
                >
                  {groups.map(name => <MenuItem key={name} value={name}>{name}</MenuItem>)}
                </Select>
              ) : (
                <Typography variant="body2" color="text.secondary">{assignment}</Typography>
              )}
            </Box>
          );
        })}
        {filteredTeams.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
            No teams match these filters.
          </Typography>
        )}
      </Box>
    </Stack>
  );
};
