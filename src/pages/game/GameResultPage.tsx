import { useState } from 'react';
import { Box, Stack, Typography, useMediaQuery, useTheme } from '@mui/material';
import DriveSummary from '../../components/game/DriveSummary';
import GameMatchupHeader from '../../components/game/GameMatchupHeader';
import { TeamInfoModal } from '../../components/team/TeamInfoModal';
import { resolveHomeAway, resolveTeamSide } from '../../domain/utils/gameDisplay';
import { buildSimMatchup } from '../../domain/utils/simMatchup';
import type { GameResultPageData } from '../../types/pages';
import { GamePlayerBoxScore } from './game-result/GamePlayerBoxScore';
import { GameResultOverview } from './game-result/GameResultOverview';
import { GameTeamComparison } from './game-result/GameTeamComparison';
import { PreviousMatchupsPanel } from './game-shared/PreviousMatchupsPanel';
import { GameContextPanel } from './game-shared/GameContextPanel';
import { GamePanel, GameTabbedPanel, type GameTab } from './game-shared/GamePanel';

type ResultDetailTab = 'overview' | 'team-stats' | 'box-score';
type ResultMobileTab = ResultDetailTab | 'drives' | 'matchup';

type GameResultPageProps = {
  data: GameResultPageData;
};

const GameResultPage = ({ data }: GameResultPageProps) => {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('lg'));
  const { game, drives, resultSummary } = data;
  const [railTab, setRailTab] = useState<ResultDetailTab>('overview');
  const [mobileTab, setMobileTab] = useState<ResultMobileTab>('overview');
  const [selectedTeam, setSelectedTeam] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const { home, away, neutral } = resolveHomeAway(game);
  const awaySide = resolveTeamSide(game, away.id);
  const homeSide = resolveTeamSide(game, home.id);
  const matchup = buildSimMatchup(game);
  const awayKey = away.id === game.teamA.id ? 'teamA' : 'teamB';
  const homeKey = home.id === game.teamA.id ? 'teamA' : 'teamB';
  const hasPlayByPlay = drives.length > 0;

  const overviewTab = { value: 'overview', label: 'Overview' } as const;
  const statsTabs = [
    { value: 'team-stats', label: 'Stats' },
    { value: 'box-score', label: 'Box Score' },
  ] as const;
  const resultTabs: Array<GameTab<ResultDetailTab>> = [overviewTab, ...statsTabs];
  const mobileTabs: Array<GameTab<ResultMobileTab>> = [
    overviewTab,
    ...(hasPlayByPlay ? [{ value: 'drives', label: 'Drives' }] as const : []),
    ...statsTabs,
    { value: 'matchup', label: 'Matchup' },
  ];

  const handleTeamClick = (teamName: string) => {
    setSelectedTeam(teamName);
    setModalOpen(true);
  };

  const context = (
    <GameContextPanel
      awayTeam={away}
      homeTeam={home}
      awaySide={awaySide}
      homeSide={homeSide}
      completed
    />
  );
  const previousMatchups = (
    <PreviousMatchupsPanel
      teamA={game.teamA}
      teamB={game.teamB}
      matchups={data.previousMatchups.rows}
      series={data.previousMatchups.series}
    />
  );

  const unavailableCopy = (
    <Typography variant="body2" sx={{ color: 'text.secondary' }}>
      Play-by-play is unavailable for this game.
    </Typography>
  );

  const renderDetail = (tab: ResultDetailTab) => {
    if (tab === 'overview') {
      return (
        <GameResultOverview data={data} floatingReadout={isDesktop}>
          {!isDesktop && !hasPlayByPlay && unavailableCopy}
        </GameResultOverview>
      );
    }
    if (tab === 'team-stats') {
      return (
        <GameTeamComparison
          awayTeam={away}
          homeTeam={home}
          awaySummary={resultSummary[awayKey]}
          homeSummary={resultSummary[homeKey]}
        />
      );
    }
    return (
      <GamePlayerBoxScore
        awayTeam={away}
        homeTeam={home}
        awayBoxScore={resultSummary.boxScore[awayKey]}
        homeBoxScore={resultSummary.boxScore[homeKey]}
      />
    );
  };

  const renderMobileDetail = (tab: ResultMobileTab) => {
    if (tab === 'drives') {
      return <DriveSummary drives={drives} variant="page" matchup={matchup} embedded />;
    }
    if (tab === 'matchup') {
      return (
        <Stack spacing={1.25}>
          {context}
          {data.previousMatchups.rows.length > 0 && previousMatchups}
        </Stack>
      );
    }
    return renderDetail(tab);
  };

  return (
    <>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          flex: { lg: 1 },
          minHeight: { lg: 0 },
          gap: 1.25,
          overflow: { lg: 'hidden' },
        }}
      >
        <Box sx={{ flexShrink: 0 }}>
          <GameMatchupHeader
            game={game}
            away={{
              team: away,
              rank: awaySide.rank,
              score: awaySide.score,
              winner: game.winnerId === away.id,
            }}
            home={{
              team: home,
              rank: homeSide.rank,
              score: homeSide.score,
              winner: game.winnerId === home.id,
            }}
            neutral={neutral}
            mode="result"
            overtime={game.overtime}
            onTeamClick={handleTeamClick}
          />
        </Box>

        {isDesktop ? (
          <Box
            component="section"
            aria-label="Game result details"
            sx={{
              display: 'grid',
              gridTemplateColumns:
                'minmax(0, 1.1fr) minmax(320px, 1fr) minmax(340px, 0.95fr)',
              gap: 1.25,
              flex: 1,
              minHeight: 0,
              overflow: 'hidden',
            }}
          >
            {hasPlayByPlay ? (
              <DriveSummary drives={drives} variant="page" matchup={matchup} />
            ) : (
              <GamePanel title="Drive Summary">{unavailableCopy}</GamePanel>
            )}
            <Box sx={{ minHeight: 0 }}>
              <GameTabbedPanel
                tabs={resultTabs}
                value={railTab}
                onChange={setRailTab}
                ariaLabel="Game result sections"
              >
                {renderDetail(railTab)}
              </GameTabbedPanel>
            </Box>
            <Box
              component="aside"
              aria-label="Matchup"
              sx={{
                display: 'grid',
                gridTemplateRows: 'auto minmax(0, 1fr)',
                gap: 1.25,
                minHeight: 0,
              }}
            >
              {context}
              {data.previousMatchups.rows.length > 0 && previousMatchups}
            </Box>
          </Box>
        ) : (
          <Box
            sx={{
              '& > section': {
                bgcolor: 'transparent',
                border: 0,
                gap: 1.25,
                overflow: 'visible',
              },
              '& > section > .MuiTabs-root': {
                bgcolor: 'background.paper',
                border: 1,
                borderColor: 'divider',
                borderRadius: 1,
                '& .MuiTab-root': {
                  flex: '1 1 auto',
                  minWidth: 0,
                  px: 0.5,
                  whiteSpace: 'nowrap',
                  typography: 'caption',
                  textTransform: 'none',
                  fontWeight: 600,
                },
              },
              '& > section > [role="tabpanel"]': { p: 0 },
            }}
          >
            <GameTabbedPanel
              tabs={mobileTabs}
              value={mobileTab}
              onChange={setMobileTab}
              ariaLabel="Game result sections"
              scrollable={false}
            >
              {mobileTab === 'matchup'
                ? renderMobileDetail(mobileTab)
                : <GamePanel>{renderMobileDetail(mobileTab)}</GamePanel>}
            </GameTabbedPanel>
          </Box>
        )}
      </Box>

      <TeamInfoModal
        teamName={selectedTeam}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
      />
    </>
  );
};

export default GameResultPage;
