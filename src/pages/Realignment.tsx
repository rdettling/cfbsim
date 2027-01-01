import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Stack } from '@mui/material';
import { PageLayout } from '../components/layout/PageLayout';
import StageUnavailableState from '../components/layout/StageUnavailableState';
import { useDomainData } from '../domain/hooks';
import {
  validateNextSeasonConfiguration,
  updateNextSeasonConfiguration,
} from '../domain/league/commands/nextSeasonConfiguration';
import { loadRealignment } from '../domain/league/loaders/loadRealignment';
import type { NextSeasonConfiguration } from '../types/domain';
import { OffseasonStageMismatchError } from '../types/league';
import type { RealignmentPageData } from '../types/pages';
import { ConferenceSetupPanel } from './next-season-setup/ConferenceSetupPanel';
import { AppliedSeasonSetup } from './next-season-setup/AppliedSeasonSetup';
import { PostseasonSetupPanel } from './next-season-setup/PostseasonSetupPanel';

const Realignment = () => {
  const [configuration, setConfiguration] = useState<NextSeasonConfiguration | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const configurationSaveLock = useRef(false);

  const { data, loading, error, refetch } = useDomainData<RealignmentPageData>({
    fetcher: loadRealignment,
  });

  useEffect(() => {
    setConfiguration(data?.configuration ?? null);
  }, [data]);

  const handleConfigurationChange = async (patch: Partial<NextSeasonConfiguration>) => {
    if (!configuration || configurationSaveLock.current) return;
    configurationSaveLock.current = true;

    const previous = configuration;
    let optimistic: NextSeasonConfiguration;
    try {
      optimistic = validateNextSeasonConfiguration({
        ...configuration,
        ...patch,
      });
    } catch (configurationError) {
      setSaveError(
        configurationError instanceof Error
          ? configurationError.message
          : 'The configuration is invalid.',
      );
      configurationSaveLock.current = false;
      return;
    }

    setConfiguration(optimistic);
    setSaving(true);
    setSaveError(null);
    try {
      const authoritative = await updateNextSeasonConfiguration(patch);
      setConfiguration(authoritative);
    } catch (configurationError) {
      setConfiguration(previous);
      setSaveError(
        configurationError instanceof Error
          ? configurationError.message
          : 'The configuration could not be saved.',
      );
      if (configurationError instanceof OffseasonStageMismatchError) {
        await refetch();
      }
    } finally {
      configurationSaveLock.current = false;
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <PageLayout loading error={null}>
        {null}
      </PageLayout>
    );
  }

  if (error || !data) {
    return (
      <PageLayout loading={false} error={error || 'Next season setup could not be loaded.'}>
        {null}
      </PageLayout>
    );
  }

  const navigationData = {
    ...data,
    advanceDisabled: data.access === 'current' && (saving || !data.preview),
  };

  if (data.applied) {
    return (
      <PageLayout loading={false} error={null} navbarData={navigationData} containerMaxWidth="xl" desktopViewportConstrained>
        <AppliedSeasonSetup setup={data.applied} userConference={data.team.conference} />
      </PageLayout>
    );
  }

  if (data.access !== 'current') {
    return (
      <PageLayout loading={false} error={null} navbarData={navigationData} containerMaxWidth="lg">
        <StageUnavailableState
          title="Next season setup unavailable"
          description="Open Setup during the offseason to view the next season’s rules."
          currentStage={data.info.stage}
        />
      </PageLayout>
    );
  }

  if (!configuration) {
    return (
      <PageLayout
        loading={false}
        error="Next season configuration could not be loaded."
        navbarData={navigationData}
      >
        {null}
      </PageLayout>
    );
  }

  const preview = data.preview;

  return (
    <PageLayout
      loading={false}
      error={null}
      navbarData={navigationData}
      containerMaxWidth="xl"
      desktopViewportConstrained
    >
      <Stack spacing={2} sx={{ flex: { lg: 1 }, minHeight: { lg: 0 } }}>
        {saveError && (
          <Alert severity="error" sx={{ flexShrink: 0 }}>
            {saveError}
          </Alert>
        )}

        {preview ? (
          <Box
            aria-busy={saving}
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1.2fr) minmax(0, 1fr)' },
              gridTemplateRows: { lg: 'minmax(0, 1fr)' },
              alignItems: 'start',
              gap: 2,
              flex: { lg: 1 },
              minHeight: 0,
            }}
          >
            <ConferenceSetupPanel
              team={data.team}
              changes={preview.conferenceChanges}
              sourceYear={preview.dataSource.sourceYear}
              policy={configuration.conferencePolicy}
              saving={saving}
              onChange={conferencePolicy => void handleConfigurationChange({ conferencePolicy })}
            />
            <PostseasonSetupPanel
              historical={preview.historicalPostseason}
              sourceYear={preview.dataSource.sourceYear}
              previousPlayoffTeams={data.previousPlayoffTeams}
              configuration={configuration}
              saving={saving}
              onChange={handleConfigurationChange}
            />
          </Box>
        ) : (
          <Alert severity="error" action={<Button color="inherit" onClick={refetch}>Retry</Button>}>
            {data.previewError ?? 'Historical data could not be loaded.'} Setup can continue once the data is available.
          </Alert>
        )}
      </Stack>
    </PageLayout>
  );
};

export default Realignment;
