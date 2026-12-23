import { Box, Button, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { LiveSimButton } from '../../components/layout/LiveSimButton';
import { TeamLink } from '../../components/team/TeamLink';
import { TeamLogo } from '../../components/team/TeamLogo';
import { formatOpponentPrefix } from '../../domain/utils/gameDisplay';
import { DashboardPanel } from './DashboardPanel';
import type { DashboardGame, DashboardTeamClickHandler } from './types';

type DashboardGameRowProps = {
  game: DashboardGame;
  onTeamClick: DashboardTeamClickHandler;
  liveGameId: number | null;
};

const DashboardGameRow = ({ game, onTeamClick, liveGameId }: DashboardGameRowProps) => {
  const opponent = game.opponent;
  if (!opponent) return null;

  const isCompleted = game.result.length > 0;
  const prefix = formatOpponentPrefix(game.location);

  return (
    <Stack spacing={1.25} sx={{ p: 1.5 }}>
      <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
        <Box
          sx={{
            width: 32,
            flexShrink: 0,
            display: 'grid',
            placeItems: 'center',
            '& img': { maxWidth: '100%', objectFit: 'contain' },
          }}
        >
          <TeamLogo name={opponent.name} size={32} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'baseline' }}>
            {prefix && <Typography variant="body2" color="text.secondary">{prefix}</Typography>}
            <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              <TeamLink name={opponent.name} onTeamClick={onTeamClick} />
            </Box>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {opponent.ranking > 0 && `#${opponent.ranking} · `}
            {opponent.record}
            {game.label ? ` · ${game.label}` : ''}
          </Typography>
        </Box>

        {isCompleted && (
          <Stack sx={{ alignItems: 'flex-end', flexShrink: 0 }}>
            <Typography
              component="div"
              variant="h6"
              role="group"
              aria-label={game.result === 'W' ? 'Win' : 'Loss'}
              sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75, whiteSpace: 'nowrap' }}
            >
              <Typography
                component="span"
                variant="body2"
                aria-hidden
                sx={{ color: game.result === 'W' ? 'success.main' : 'error.main', fontWeight: 700 }}
              >
                {game.result}
              </Typography>
              {game.score}
            </Typography>
            <Button
              component={RouterLink}
              to={`/game/${game.id}`}
              size="small"
              aria-label="Game Summary"
              disabled={!game.id}
              sx={{ px: 0 }}
            >
              Summary
            </Button>
          </Stack>
        )}
      </Stack>

      {!isCompleted && (
        <>
          <Stack
            component="dl"
            direction="row"
            sx={{
              m: 0,
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              columnGap: 1,
              rowGap: 0.25,
              px: 1,
              py: 0.5,
              bgcolor: 'action.hover',
              borderRadius: 1,
            }}
          >
            <GameOdd label="Spread" value={game.spread} />
            <GameOdd label="Moneyline" value={game.moneyline} />
          </Stack>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: liveGameId === null ? 'auto' : 'minmax(0, 1fr) auto',
              justifyContent: liveGameId === null ? 'end' : 'stretch',
              gap: 1,
            }}
          >
            {liveGameId !== null && <LiveSimButton mode="play" gameId={liveGameId} />}
            <Button
              component={RouterLink}
              to={`/game/${game.id}`}
              size="small"
              aria-label="Game Preview"
              variant={liveGameId === null ? 'outlined' : 'text'}
              disabled={!game.id}
            >
              Preview
            </Button>
          </Box>
        </>
      )}
    </Stack>
  );
};

const GameOdd = ({ label, value }: { label: string; value: string }) => (
  <Stack direction="row" spacing={0.5} sx={{ alignItems: 'baseline' }}>
    <Typography component="dt" variant="caption" color="text.secondary">{label}</Typography>
    <Typography component="dd" variant="body2" sx={{ m: 0, fontWeight: 600 }}>
      {value || '—'}
    </Typography>
  </Stack>
);

type DashboardGamesPanelProps = {
  previousGame: DashboardGame | null;
  currentGame: DashboardGame | null;
  liveGameId: number | null;
  hasLiveGames: boolean;
  teamName: string;
  onTeamClick: DashboardTeamClickHandler;
};

type GamePanelProps = {
  title: string;
  ariaLabel: string;
  emptyMessage: string;
  game: DashboardGame | null;
  onTeamClick: DashboardTeamClickHandler;
  liveGameId?: number | null;
  browseLiveGames?: boolean;
};

const GamePanel = ({
  title,
  ariaLabel,
  emptyMessage,
  game,
  onTeamClick,
  liveGameId = null,
  browseLiveGames = false,
}: GamePanelProps) => (
  <DashboardPanel title={title} ariaLabel={ariaLabel}>
    {game?.opponent ? (
      <DashboardGameRow game={game} onTeamClick={onTeamClick} liveGameId={liveGameId} />
    ) : (
      <Stack spacing={1} sx={{ p: 1.5 }}>
        <Typography
          variant="body2"
          sx={{
            color: 'text.secondary',
          }}
        >
          {emptyMessage}
        </Typography>
        {browseLiveGames && <LiveSimButton mode="browse" />}
      </Stack>
    )}
  </DashboardPanel>
);

export const DashboardGamesPanel = ({
  previousGame,
  currentGame,
  liveGameId,
  hasLiveGames,
  teamName,
  onTeamClick,
}: DashboardGamesPanelProps) => {
  const browseLiveGames = hasLiveGames && !currentGame?.opponent;

  return (
    <Stack spacing={1.5} sx={{ minHeight: 0, alignSelf: 'start' }}>
      <GamePanel
        title="This Week"
        ariaLabel="This week"
        emptyMessage={browseLiveGames ? `${teamName} has a bye` : 'No game is scheduled this week.'}
        game={currentGame}
        onTeamClick={onTeamClick}
        liveGameId={liveGameId}
        browseLiveGames={browseLiveGames}
      />
      <GamePanel
        title="Last Week"
        ariaLabel="Last week"
        emptyMessage="No game was played last week."
        game={previousGame}
        onTeamClick={onTeamClick}
      />
    </Stack>
  );
};
