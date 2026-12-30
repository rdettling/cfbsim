import { MenuItem, Stack, TextField } from '@mui/material';
import type { PlayoffConfiguration, PlayoffSelectionRule, PlayoffTeamCount } from '../../types/domain';
import {
  createDefaultPlayoff,
  getChampionSeedCount,
  getGuaranteedChampionBids,
  getMaximumChampionBids,
} from '../../domain/league/utils/playoffConfiguration';
import { getPlayoffByeCount } from '../../domain/league/utils/playoffConfiguration';

interface PlayoffRulesEditorProps {
  playoff: PlayoffConfiguration;
  disabled: boolean;
  onChange: (playoff: PlayoffConfiguration) => void;
}

export const describePlayoffRules = (playoff: PlayoffConfiguration) => {
  const { selection } = playoff;
  const bids = selection.type === 'official-cfp' ? 'Official CFP bids'
    : selection.type === 'conference-champions' ? `${selection.autobids} conference champion bids`
      : 'All at-large';
  const priority = getChampionSeedCount(playoff);
  return `${bids} · ${priority ? `${priority} top seeds reserved for champions` : 'Straight seeding'}`;
};

export const PlayoffRulesEditor = ({ playoff, disabled, onChange }: PlayoffRulesEditorProps) => {
  const maxBids = getMaximumChampionBids(playoff.teams);
  const maxPriority = Math.min(getPlayoffByeCount(playoff.teams), getGuaranteedChampionBids(playoff));
  const changeSelection = (selection: PlayoffSelectionRule) => {
    const next = { ...playoff, selection };
    if (getChampionSeedCount(next) > getGuaranteedChampionBids(next)) next.seeding = { type: 'straight' };
    onChange(next);
  };

  return (
    <Stack spacing={1.5} sx={{ maxWidth: 480 }}>
      <TextField
        id="playoff-teams-label"
        select fullWidth size="small" label="Playoff teams" disabled={disabled} value={playoff.teams}
        onChange={event => onChange(createDefaultPlayoff(Number(event.target.value) as PlayoffTeamCount))}
      >
        {[2, 4, 12, 24].map(teams => <MenuItem key={teams} value={teams}>{teams} teams</MenuItem>)}
      </TextField>
      {maxBids > 0 && (
        <>
          <TextField
            select fullWidth size="small" label="Selection" disabled={disabled} value={playoff.selection.type}
            onChange={event => {
              const type = event.target.value as PlayoffSelectionRule['type'];
              changeSelection(type === 'conference-champions' ? { type, autobids: 1 } : { type });
            }}
          >
            {playoff.teams === 24 && <MenuItem value="official-cfp">Official CFP bids</MenuItem>}
            <MenuItem value="conference-champions">Conference champion bids</MenuItem>
            <MenuItem value="at-large">All at-large</MenuItem>
          </TextField>
          {playoff.selection.type === 'conference-champions' && (
            <TextField
              select fullWidth size="small" label="Conference champion automatic bids"
              disabled={disabled} value={playoff.selection.autobids}
              onChange={event => changeSelection({ type: 'conference-champions', autobids: Number(event.target.value) })}
            >
              {Array.from({ length: maxBids }, (_, index) => (
                <MenuItem key={index + 1} value={index + 1}>{index + 1}</MenuItem>
              ))}
            </TextField>
          )}
          <TextField
            select fullWidth size="small" label="Champion priority for top seeds"
            disabled={disabled || maxPriority === 0} value={getChampionSeedCount(playoff)}
            onChange={event => {
              const count = Number(event.target.value);
              onChange({ ...playoff, seeding: count ? { type: 'champions-first', count } : { type: 'straight' } });
            }}
          >
            <MenuItem value={0}>Straight seeding</MenuItem>
            {Array.from({ length: maxPriority }, (_, index) => (
              <MenuItem key={index + 1} value={index + 1}>{index + 1} reserved {index === 0 ? 'seed' : 'seeds'}</MenuItem>
            ))}
          </TextField>
        </>
      )}
    </Stack>
  );
};
