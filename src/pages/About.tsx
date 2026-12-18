import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { PageLayout } from '../components/layout/PageLayout';
import { PublicPageLayout } from '../components/layout/PublicPageLayout';
import { ROUTES } from '../constants/routes';
import { getStageRoute } from '../constants/stages';
import { useDomainData } from '../domain/hooks';
import { loadGuideNavigation } from '../domain/league/loaders/loadGuideNavigation';
import { GuideWorkspace } from './about/GuideWorkspace';

const PublicGuide = () => (
  <PublicPageLayout>
    <GuideWorkspace />
  </PublicPageLayout>
);

const DynastyGuide = () => {
  const { data, loading, error } = useDomainData({ fetcher: loadGuideNavigation });
  const { search } = useLocation();

  if (!loading && !error && !data) {
    return <Navigate replace to={{ pathname: ROUTES.ABOUT, search }} />;
  }

  return (
    <PageLayout loading={loading} error={error} navbarData={data ?? undefined}
      containerMaxWidth="xl" desktopViewportConstrained>
      {data && <GuideWorkspace returnPath={getStageRoute(data.info.stage)} />}
    </PageLayout>
  );
};

const About = ({ inDynasty = false }: { inDynasty?: boolean }) => {
  useEffect(() => {
    document.title = 'About and how to play | CFB Sim';
    return () => { document.title = 'CFBSim'; };
  }, []);

  return inDynasty ? <DynastyGuide /> : <PublicGuide />;
};

export default About;
