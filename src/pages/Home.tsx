import { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Typography } from '@mui/material';
import { PublicPageLayout } from '../components/layout/PublicPageLayout';
import { loadHomeData } from '../domain/league/loaders/season/loadHomeData';
import type { HomeData } from '../types/league';
import { DynastyLauncher, StartNewDynasty } from './home/DynastyLauncher';
import { WelcomeHome } from './home/WelcomeHome';

const getErrorMessage = (error: unknown) =>
  error instanceof Error && error.message
    ? error.message
    : 'Home data could not be loaded.';

const Home = () => {
  const [data, setData] = useState<HomeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await loadHomeData());
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <PublicPageLayout>
      {loading ? (
        <Box role="status" sx={{ flex: 1, display: 'grid', placeContent: 'center', justifyItems: 'center', gap: 2 }}>
          <CircularProgress />
          <Typography>Loading dynasty…</Typography>
        </Box>
      ) : error || !data ? (
        <Box sx={{ maxWidth: 600 }}>
          <Alert severity="error">{error ?? 'Home data is unavailable.'}</Alert>
          <Button variant="contained" onClick={loadData} sx={{ mt: 2 }}>Retry</Button>
        </Box>
      ) : data.info === null ? <WelcomeHome /> : (
        <Box sx={{
          width: '100%', minHeight: 0, display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 3fr) minmax(0, 1fr)' },
          gridTemplateRows: { lg: 'minmax(0, auto)' }, gap: 2,
        }}>
          <DynastyLauncher data={data} />
          <StartNewDynasty />
        </Box>
      )}
    </PublicPageLayout>
  );
};

export default Home;
