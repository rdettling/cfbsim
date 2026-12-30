import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { PageLayout } from '../components/layout/PageLayout';
import { TeamInfoModal } from '../components/team/TeamInfoModal';
import { useDomainData } from '../domain/hooks';
import { loadPlayoffBracket } from '../domain/league/loaders/postseason/loadPlayoffBracket';
import type { PlayoffBracketPageData } from '../types/pages';
import { PostseasonBracketView } from './playoff/PostseasonBracketView';
import { ROUTES } from '../constants/routes';

const Playoff = () => {
  const navigate = useNavigate();
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState('');
  const { data, loading, error } = useDomainData<PlayoffBracketPageData>({
    fetcher: loadPlayoffBracket,
  });

  const handleTeamClick = (teamName: string) => {
    setSelectedTeam(teamName);
    setModalOpen(true);
  };

  if (data && data.format !== 12 && data.format !== 24) {
    return <Navigate to={ROUTES.BOWL_GAMES} replace />;
  }

  return (
    <PageLayout
      loading={loading}
      error={error}
      containerMaxWidth="xl"
      desktopViewportConstrained
      navbarData={data ?? undefined}
    >
      {data && (
        <>
          <PostseasonBracketView
            bracket={data.bracket}
            playoff={data.playoff}
            hasTeams={data.hasTeams}
            headingLevel="h1"
            onGameClick={gameId => navigate(`/game/${gameId}`)}
            onTeamClick={handleTeamClick}
          />
          <TeamInfoModal
            teamName={selectedTeam}
            open={modalOpen}
            onClose={() => setModalOpen(false)}
          />
        </>
      )}
    </PageLayout>
  );
};

export default Playoff;
