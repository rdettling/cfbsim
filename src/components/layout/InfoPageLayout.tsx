import { Box, Typography } from '@mui/material';
import { useEffect, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useDomainData } from '../../domain/hooks';
import { loadInfoNavigation } from '../../domain/league/loaders/loadInfoNavigation';
import { PageLayout } from './PageLayout';
import { PublicPageLayout } from './PublicPageLayout';

const InfoPageContent = ({ title, children }: {
  title: string;
  children: ReactNode;
}) => (
  <Box sx={{ flex: { lg: 1 }, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
    <Typography component="h1" variant="h5" sx={{ flexShrink: 0 }}>{title}</Typography>
    {children}
  </Box>
);

const DynastyInfoPage = ({ title, publicPath, children }: {
  title: string;
  publicPath: string;
  children: ReactNode;
}) => {
  const { data, loading, error } = useDomainData({ fetcher: loadInfoNavigation });
  const { search, hash } = useLocation();

  if (!loading && !error && !data) {
    return <Navigate replace to={{ pathname: publicPath, search, hash }} />;
  }

  return (
    <PageLayout loading={loading} error={error} navbarData={data ?? undefined}
      containerMaxWidth="xl" desktopViewportConstrained>
      {data && (
        <InfoPageContent title={title}>
          {children}
        </InfoPageContent>
      )}
    </PageLayout>
  );
};

const InfoPageLayout = ({ title, dynastyFallbackPath, children }: {
  title: string;
  dynastyFallbackPath?: string;
  children: ReactNode;
}) => {
  useEffect(() => {
    document.title = `${title} | CFB Sim`;
    return () => { document.title = 'CFBSim'; };
  }, [title]);

  return dynastyFallbackPath ? (
    <DynastyInfoPage title={title} publicPath={dynastyFallbackPath}>{children}</DynastyInfoPage>
  ) : (
    <PublicPageLayout>
      <InfoPageContent title={title}>{children}</InfoPageContent>
    </PublicPageLayout>
  );
};

export default InfoPageLayout;
