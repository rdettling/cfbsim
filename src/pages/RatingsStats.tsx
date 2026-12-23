import { useState } from 'react';
import { PageLayout } from '../components/layout/PageLayout';
import { TeamInfoModal } from '../components/team/TeamInfoModal';
import { useDomainData } from '../domain/hooks';
import { loadRatingsStats } from '../domain/league/loaders/ratingsStats';
import type { RatingsStatsPageData } from '../types/pages';
import { RatingsWorkspace } from './ratings-stats/RatingsWorkspace';

const RatingsStats = () => {
  const [selectedTeam, setSelectedTeam] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const { data, loading, error } = useDomainData<RatingsStatsPageData>({
    fetcher: loadRatingsStats,
  });

  const handleTeamClick = (teamName: string) => {
    setSelectedTeam(teamName);
    setModalOpen(true);
  };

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
          <RatingsWorkspace data={data} onTeamClick={handleTeamClick} />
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

export default RatingsStats;
