import { Box, Button, MenuItem, Select, Stack, Typography } from '@mui/material';
import { ConferenceLogo } from '../../components/team/TeamLogo';
import type { CustomConferencePlan, PreviewData, ResolvedConferenceAlignment } from '../../types/domain';

export const conferenceGameFieldId = (name: string) => `conference-game-target-${name}`;

export const ConferenceGamesSection = ({
  preview,
  plan,
  resolved,
  custom,
  disabled,
  onCustomize,
  onPlanChange,
}: {
  preview: PreviewData;
  plan: CustomConferencePlan;
  resolved: ResolvedConferenceAlignment;
  custom: boolean;
  disabled: boolean;
  onCustomize: () => void;
  onPlanChange: (plan: CustomConferencePlan) => void;
}) => {
  const counts = new Map<string, number>();
  for (const name of Object.values(resolved.assignments)) {
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }

  return (
    <Stack spacing={1.5}>
      {!custom && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button size="small" disabled={disabled} onClick={onCustomize}>Customize games</Button>
        </Box>
      )}
      <Box>
        {preview.conferences.map(({ name }) => {
          const count = counts.get(name) ?? 0;
          const targets = resolved.allowedGameTargets[name] ?? [];
          const setting = plan.conferenceGames[name];
          const value = setting.mode === 'manual' ? setting.target : 'automatic';
          const invalid = typeof value === 'number' && count > 1 && !targets.includes(value);
          const games = resolved.conferenceGames[name];
          return (
            <Stack key={name} direction="row" spacing={1} sx={{
              justifyContent: 'space-between', alignItems: 'center', minHeight: 52,
              py: 0.75, borderTop: '1px solid', borderColor: 'divider',
            }}>
              <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', minWidth: 0 }}>
                <Box aria-hidden="true" sx={{ display: 'grid', placeItems: 'center', width: 36, flexShrink: 0, '& > img': { width: '100%', objectFit: 'contain' } }}>
                  <ConferenceLogo name={name} size={24} />
                </Box>
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{name}</Typography>
                  <Typography variant="caption" color="text.secondary">{count} {count === 1 ? 'team' : 'teams'}</Typography>
                </Box>
              </Stack>
              {!custom || count < 2 ? (
                <Typography variant="body2" color="text.secondary">
                  {games === undefined ? '—' : `${games} games per team`}
                </Typography>
              ) : (
                <Select
                  size="small"
                  value={value}
                  error={invalid}
                  SelectDisplayProps={{
                    id: conferenceGameFieldId(name),
                    'aria-label': `Conference games for ${name}`,
                  }}
                  disabled={disabled || targets.length === 0}
                  sx={{ minWidth: { xs: 128, sm: 152 } }}
                  onChange={event => onPlanChange({
                    ...plan,
                    conferenceGames: {
                      ...plan.conferenceGames,
                      [name]: event.target.value === 'automatic'
                        ? { mode: 'automatic' }
                        : { mode: 'manual', target: Number(event.target.value) },
                    },
                  })}
                >
                  <MenuItem value="automatic">
                    {value === 'automatic' && games !== undefined ? `Automatic (${games})` : 'Automatic'}
                  </MenuItem>
                  {invalid && <MenuItem value={value} disabled>{value} games (unavailable)</MenuItem>}
                  {targets.map(target => (
                    <MenuItem key={target} value={target}>{target} {target === 1 ? 'game' : 'games'}</MenuItem>
                  ))}
                </Select>
              )}
            </Stack>
          );
        })}
      </Box>
    </Stack>
  );
};
