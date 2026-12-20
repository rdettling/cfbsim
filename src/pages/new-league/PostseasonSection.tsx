import {
  Box,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Select,
  Switch,
} from '@mui/material';
import type { PlayoffTeamCount } from '../../types/domain';

export const PostseasonSection = ({
  teams,
  autobids,
  topSeeds,
  eligibleConferences,
  disabled,
  onTeamsChange,
  onAutobidsChange,
  onTopSeedsChange,
}: {
  teams: PlayoffTeamCount;
  autobids: number;
  topSeeds: boolean;
  eligibleConferences: number;
  disabled: boolean;
  onTeamsChange: (value: PlayoffTeamCount) => void;
  onAutobidsChange: (value: number) => void;
  onTopSeedsChange: (value: boolean) => void;
}) => {
  return (
    <Box sx={{ maxWidth: 480 }}>
      <FormControl fullWidth size="small">
        <InputLabel id="playoff-teams-label">Playoff teams</InputLabel>
        <Select
          labelId="playoff-teams-label"
          value={teams}
          label="Playoff teams"
          disabled={disabled}
          onChange={event => onTeamsChange(Number(event.target.value) as PlayoffTeamCount)}
        >
          <MenuItem value={2}>2 Teams (BCS)</MenuItem>
          <MenuItem value={4}>4 Teams</MenuItem>
          <MenuItem value={12}>12 Teams</MenuItem>
        </Select>
      </FormControl>
      {teams === 12 && (
        <>
          <FormControl fullWidth size="small" sx={{ mt: 1.5 }}>
            <InputLabel id="autobids-label">Conference champion automatic bids</InputLabel>
            <Select
              labelId="autobids-label"
              value={autobids}
              label="Conference champion automatic bids"
              disabled={disabled}
              onChange={event => onAutobidsChange(Number(event.target.value))}
            >
              {Array.from(
                { length: Math.min(10, eligibleConferences) + 1 },
                (_, value) => (
                  <MenuItem key={value} value={value} disabled={topSeeds && value < 4}>
                    {value}
                  </MenuItem>
                ),
              )}
            </Select>
          </FormControl>
          <FormControlLabel
            sx={{ mt: 1.5 }}
            control={
              <Switch
                checked={topSeeds}
                disabled={disabled || eligibleConferences < 4}
                onChange={event => {
                  onTopSeedsChange(event.target.checked);
                  if (event.target.checked && autobids < 4) onAutobidsChange(4);
                }}
              />
            }
            label="Conference champions receive the top four seeds"
          />
        </>
      )}
    </Box>
  );
};
