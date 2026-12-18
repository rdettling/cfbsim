import {
  Alert,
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
import { TeamLogo } from '../../components/team/TeamLogo';
import type { PreviewData } from '../../types/domain';

const conferenceName = (value: string | null) => value ?? 'Independent';
const desktopColumns = 'minmax(0, 1fr) minmax(104px, 0.35fr) 72px';

export const ProgramSection = ({
  years,
  selectedYear,
  preview,
  selectedTeam,
  search,
  loading,
  onYearChange,
  onSearchChange,
  onSelect,
}: {
  years: string[];
  selectedYear: string;
  preview: PreviewData;
  selectedTeam: string | null;
  search: string;
  loading: boolean;
  onYearChange: (year: string) => void;
  onSearchChange: (value: string) => void;
  onSelect: (value: string) => void;
}) => {
  const normalized = search.trim().toLocaleLowerCase();
  const teams = preview.teams.filter(team =>
    `${team.name} ${team.mascot}`.toLocaleLowerCase().includes(normalized),
  );

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ flexShrink: 0 }}>
        <Typography id="new-league-program-heading" component="h2" variant="h6" tabIndex={-1} sx={{ outline: 'none' }}>
          Choose your program
        </Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mt: 1.25 }}>
          <FormControl size="small" sx={{ minWidth: { sm: 190 } }}>
            <InputLabel id="starting-season-label">Starting season</InputLabel>
            <Select
              labelId="starting-season-label"
              value={selectedYear}
              label="Starting season"
              disabled={loading}
              onChange={event => onYearChange(event.target.value)}
            >
              {years.map(year => (
                <MenuItem key={year} value={year}>{year} Season</MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField
            fullWidth
            size="small"
            label="Search programs"
            value={search}
            disabled={loading}
            onChange={event => onSearchChange(event.target.value)}
          />
        </Stack>
        {loading && (
          <Alert severity="info" sx={{ mt: 1.5 }} aria-live="polite">
            Loading season data…
          </Alert>
        )}
      </Box>
      <Box aria-hidden="true" sx={{
        display: { xs: 'none', sm: 'grid' }, gridTemplateColumns: desktopColumns,
        mt: 1.5, px: 1, py: 0.75, gap: 1, flexShrink: 0,
        bgcolor: 'background.default', borderBottom: '1px solid', borderColor: 'divider',
        typography: 'caption', color: 'text.secondary', fontWeight: 600,
        scrollbarGutter: 'stable', overflowY: 'auto',
      }}>
        <span>Program</span><span>Conference</span><span>Prestige</span>
      </Box>
      <Box role="region" aria-label="Programs" sx={{
        flex: 1, minHeight: 0, overflowY: 'auto', scrollbarGutter: 'stable', mt: { xs: 1.5, sm: 0 },
      }}>
        <Stack>
          {teams.map(team => (
            <Button
              key={team.name}
              disabled={loading}
              onClick={() => onSelect(team.name)}
              aria-pressed={selectedTeam === team.name}
              aria-label={`${team.name} ${team.mascot}, ${conferenceName(team.conferenceName)}, prestige ${team.prestige}`}
              sx={{
                display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr) auto', sm: desktopColumns },
                justifyContent: 'stretch', gap: 1, textAlign: 'left', minHeight: 40, px: 1, py: 0.5,
                borderRadius: 0, borderBottom: '1px solid', borderColor: 'divider',
                bgcolor: selectedTeam === team.name ? 'action.selected' : 'background.paper',
                color: 'text.primary',
                '&[aria-pressed="true"]:hover': { bgcolor: 'action.selected' },
              }}
            >
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0 }}>
                <TeamLogo name={team.name} size={26} />
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {team.name} {team.mascot}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: { sm: 'none' } }}>
                    {conferenceName(team.conferenceName)}
                  </Typography>
                </Box>
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ display: { xs: 'none', sm: 'block' } }}>
                {conferenceName(team.conferenceName)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                <Box component="span" sx={{ display: { sm: 'none' } }}>Prestige </Box>{team.prestige}
              </Typography>
            </Button>
          ))}
          {!teams.length && (
            <Typography sx={{ color: 'text.secondary', py: 3, textAlign: 'center' }}>
              No programs match this search.
            </Typography>
          )}
        </Stack>
      </Box>
    </Box>
  );
};
