import { Alert, Button, Paper, Stack, Tab, Tabs, Typography } from '@mui/material';
import { useRef, useState } from 'react';
import { PageLayout } from '../components/layout/PageLayout';
import StageUnavailableState from '../components/layout/StageUnavailableState';
import { useDomainData } from '../domain/hooks';
import { setPreseasonStarters } from '../domain/league/commands/setPreseasonStarters';
import { loadPreseasonLineup } from '../domain/league/loaders/season/loadPreseasonLineup';
import { DepthChart } from './set-starters/DepthChart';

export default function SetStarters() {
  const { data, loading, error, refresh } = useDomainData({ fetcher: loadPreseasonLineup });
  const [position, setPosition] = useState('qb');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const editLock = useRef(false);
  const group = data?.positions.find(candidate => candidate.position === position);

  const movePlayer = async (from: number, to: number) => {
    if (!data || !group || editLock.current || from === to) return;
    const expectedPlayerIds = group.players.map(player => player.id);
    const playerIds = [...expectedPlayerIds];
    const [playerId] = playerIds.splice(from, 1);
    playerIds.splice(to, 0, playerId);

    editLock.current = true;
    setSaving(true);
    setSaveError(null);
    try {
      await setPreseasonStarters({ year: data.info.currentYear, position, playerIds, expectedPlayerIds });
      await refresh();
    } catch (failure) {
      setSaveError(failure instanceof Error ? failure.message : 'Could not save your lineup.');
    } finally {
      editLock.current = false;
      setSaving(false);
    }
  };

  return (
    <PageLayout
      loading={loading}
      error={error}
      navbarData={data ? { ...data, advanceDisabled: saving } : undefined}
      desktopViewportConstrained
    >
      {data && (data.info.stage === 'set_starters' ? (
        <Stack spacing={1.25} sx={{ minHeight: 0 }}>
          {saveError && <Alert severity="error" action={<Button color="inherit" onClick={() => void refresh()}>Refresh</Button>}>{saveError}</Alert>}
          <Paper variant="outlined" sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
            <Tabs
              value={position}
              onChange={(_, value: string) => setPosition(value)}
              variant="scrollable"
              aria-label="Positions"
              sx={{ flexShrink: 0, borderBottom: 1, borderColor: 'divider', minHeight: 40 }}
            >
              {data.positions.map(group => (
                <Tab
                  key={group.position}
                  value={group.position}
                  label={group.position.toUpperCase()}
                  sx={{ minWidth: 48, minHeight: 40 }}
                />
              ))}
            </Tabs>
            {group && <DepthChart key={position} group={group} saving={saving} onMove={(from, to) => void movePlayer(from, to)} />}
            <Typography variant="caption" color="text.secondary" sx={{ px: { xs: 1, sm: 2 }, py: 1, flexShrink: 0 }}>
              Backups who haven’t used a redshirt will receive one during offseason roster progression.
            </Typography>
          </Paper>
        </Stack>
      ) : <StageUnavailableState title="Lineup editing unavailable" description="Open Set Starters in the preseason calendar to edit your lineup." currentStage={data.info.stage} />)}
    </PageLayout>
  );
}
