import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Chip,
  Paper,
  Stack,
  Tab,
  Tabs,
  Typography,
} from '@mui/material';
import { PageLayout } from '../components/layout/PageLayout';
import { TeamInfoModal } from '../components/team/TeamInfoModal';
import { useDomainData } from '../domain/hooks';
import { loadSuperlatives } from '../domain/league/loaders/superlatives';
import { GameSwing } from './superlatives/GameSwing';
import { formatProbability } from './superlatives/presentation';
import { SuperlativesDesktopTable } from './superlatives/SuperlativesDesktopTable';
import { SuperlativesMobileList } from './superlatives/SuperlativesMobileList';

const tabs = {
  upsets: {
    title: 'Biggest Upsets',
    metricLabel: 'Pregame Chance',
    empty: 'No qualifying upsets yet',
  },
  crazy: {
    title: 'Craziest Games',
    metricLabel: 'Win Probability Swings',
    empty: 'No qualifying swings yet',
  },
  comebacks: {
    title: 'Biggest Comebacks',
    metricLabel: 'Largest Deficit',
    empty: 'No comebacks yet',
  },
} as const;
type SuperlativesTab = keyof typeof tabs;

const Superlatives = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const activeTab = requestedTab === 'crazy' || requestedTab === 'comebacks' ? requestedTab : 'upsets';
  const tab = tabs[activeTab];
  const [selectedTeam, setSelectedTeam] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const { data, loading, error } = useDomainData({ fetcher: loadSuperlatives });

  useEffect(() => {
    document.title = 'Superlatives';
    return () => { document.title = 'College Football'; };
  }, []);

  const openTeam = (name: string) => {
    setSelectedTeam(name);
    setModalOpen(true);
  };

  const rows = useMemo(() => {
    if (!data) return [];
    switch (activeTab) {
      case 'upsets':
        return data.upsets.map(game => ({
          game,
          metric: <Chip label={formatProbability(game.winnerWinProbability)} size="small" color="warning" variant="outlined" />,
        }));
      case 'crazy':
        return data.crazyGames.map(game => ({
          game,
          metric: (
            <GameSwing
              chances={game.winnerTimeline}
              biggestRise={game.chaos.biggestRise}
              biggestFall={game.chaos.biggestFall}
            />
          ),
        }));
      case 'comebacks':
        return data.comebacks.map(game => {
          const { deficit, winnerScore, loserScore, clock } = game.comeback;
          const time = clock.period === 'overtime'
            ? `OT ${clock.round}`
            : `Q${clock.quarter} · ${Math.floor(clock.secondsLeft / 60)}:${String(clock.secondsLeft % 60).padStart(2, '0')}`;
          return {
            game,
            metric: (
              <Stack spacing={0.25}>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {deficit}-point comeback
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  Down {loserScore}–{winnerScore} · {time}
                </Typography>
              </Stack>
            ),
          };
        });
    }
  }, [activeTab, data]);

  const viewProps = { rows, label: tab.title, metricLabel: tab.metricLabel, onTeamClick: openTeam };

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
          <Tabs
            value={activeTab}
            onChange={(_, value: SuperlativesTab) => setSearchParams(value === 'upsets' ? {} : { tab: value })}
            aria-label="Superlative categories"
            sx={{
              mb: 1.5,
              borderBottom: 1,
              borderColor: 'divider',
              '& .MuiTab-root': {
                flex: { xs: 1, sm: '0 0 auto' },
                minWidth: 0,
                maxWidth: { xs: 'none', sm: 360 },
                px: { xs: 0.5, sm: 2 },
                textTransform: 'none',
              },
            }}
          >
            {Object.entries(tabs).map(([key, item]) => (
              <Tab key={key} id={`superlatives-tab-${key}`} aria-controls="superlatives-panel" value={key} label={item.title} />
            ))}
          </Tabs>

          <Stack
            id="superlatives-panel"
            role="tabpanel"
            aria-labelledby={`superlatives-tab-${activeTab}`}
            tabIndex={0}
            spacing={1.5}
            sx={{ flex: { lg: 1 }, minHeight: 0 }}
          >
            {rows.length ? (
              <>
                <SuperlativesDesktopTable {...viewProps} />
                <SuperlativesMobileList {...viewProps} />
              </>
            ) : (
              <Paper variant="outlined" sx={{ p: 3, textAlign: 'center' }}>
                {activeTab !== 'upsets' && !data.playRankingsAvailable ? (
                  <Typography variant="body2">Play-by-play rankings will resume when next season’s games begin.</Typography>
                ) : (
                  <>
                    <Typography variant="h6">{tab.empty}</Typography>
                    <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
                      Qualifying games will appear as the season progresses.
                    </Typography>
                  </>
                )}
              </Paper>
            )}
          </Stack>

          <TeamInfoModal teamName={selectedTeam} open={modalOpen} onClose={() => setModalOpen(false)} />
        </>
      )}
    </PageLayout>
  );
};

export default Superlatives;
