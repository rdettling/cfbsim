import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { getStageRoute } from '../../constants/stages';
import { useDomainData } from '../../domain/hooks';
import { loadInfoNavigation } from '../../domain/league/loaders/loadInfoNavigation';
import { PageLayout } from './PageLayout';

export const DynastyInfoLayout = ({ publicPath, children }: {
  publicPath: string;
  children: (returnPath: string) => ReactNode;
}) => {
  const { data, loading, error } = useDomainData({ fetcher: loadInfoNavigation });
  const { search } = useLocation();

  if (!loading && !error && !data) {
    return <Navigate replace to={{ pathname: publicPath, search }} />;
  }

  return (
    <PageLayout loading={loading} error={error} navbarData={data ?? undefined}
      containerMaxWidth="xl" desktopViewportConstrained>
      {data && children(getStageRoute(data.info.stage))}
    </PageLayout>
  );
};
