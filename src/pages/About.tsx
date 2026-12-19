import { useEffect } from 'react';
import { DynastyInfoLayout } from '../components/layout/DynastyInfoLayout';
import { PublicPageLayout } from '../components/layout/PublicPageLayout';
import { ROUTES } from '../constants/routes';
import { GuideWorkspace } from './about/GuideWorkspace';

const About = ({ inDynasty = false }: { inDynasty?: boolean }) => {
  useEffect(() => {
    document.title = 'About and how to play | CFB Sim';
    return () => { document.title = 'CFBSim'; };
  }, []);

  return inDynasty ? (
    <DynastyInfoLayout publicPath={ROUTES.ABOUT}>
      {returnPath => <GuideWorkspace returnPath={returnPath} />}
    </DynastyInfoLayout>
  ) : (
    <PublicPageLayout>
      <GuideWorkspace />
    </PublicPageLayout>
  );
};

export default About;
