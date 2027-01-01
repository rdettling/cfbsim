import { useMemo, useState, type ReactNode } from 'react';
import { Box, Divider, Stack, Typography } from '@mui/material';
import WinProbabilityChart from '../../../components/game/WinProbabilityChart';
import { rankBiggestPlays } from '../../../domain/league/utils/winProbabilitySwings';
import { buildWinProbabilityTimeline } from '../../../domain/sim/winProbabilityTimeline';
import type { GameResultPageData } from '../../../types/pages';
import { BiggestPlays } from './BiggestPlays';
import { GameRecap } from './GameRecap';

const BIGGEST_PLAY_COUNT = 5;

type GameResultOverviewProps = {
  data: GameResultPageData;
  floatingReadout: boolean;
  children?: ReactNode;
};

export const GameResultOverview = ({ data, floatingReadout, children }: GameResultOverviewProps) => {
  const { game, drives } = data;
  const [hoveredPlay, setHoveredPlay] = useState<number | null>(null);
  const [focusedPlay, setFocusedPlay] = useState<number | null>(null);
  const focusIsTeamA = data.team.id !== game.teamB.id;
  const winProbability = useMemo(() => buildWinProbabilityTimeline(
    { teamAId: game.teamA.id, scoreA: game.scoreA, scoreB: game.scoreB },
    drives,
    game.winProbA,
    null,
    true,
  ), [game, drives]);
  const hasWinProbability = winProbability.some(point => point.play !== null);
  const biggestPlays = useMemo(() =>
    rankBiggestPlays(winProbability).slice(0, BIGGEST_PLAY_COUNT), [winProbability]);

  return (
    <Stack spacing={1.5}>
      <GameRecap story={game.story} />
      {hasWinProbability && (
        <>
          <Divider />
          <Box component="section" aria-label="Win probability">
            <Typography component="h2" variant="subtitle2">Win Probability</Typography>
            <WinProbabilityChart
              points={winProbability}
              team={focusIsTeamA ? game.teamA : game.teamB}
              opponent={focusIsTeamA ? game.teamB : game.teamA}
              focusIsTeamA={focusIsTeamA}
              maxPlotHeight="160px"
              floatingReadout={floatingReadout}
              hoveredIndex={hoveredPlay}
              focusedIndex={focusedPlay}
              complete
            />
          </Box>
        </>
      )}
      {biggestPlays.length > 0 && (
        <>
          <Divider />
          <BiggestPlays
            plays={biggestPlays}
            teamA={game.teamA.name}
            teamB={game.teamB.name}
            onHoverPlay={setHoveredPlay}
            onFocusPlay={setFocusedPlay}
          />
        </>
      )}
      {children}
    </Stack>
  );
};
