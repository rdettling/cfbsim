import { useEffect, useState } from 'react';
import { Box, Paper, Tab, Tabs, Typography } from '@mui/material';
import { describePlayoffRules } from '../../components/postseason/PlayoffRulesEditor';
import { getPlayoffByeCount } from '../../domain/league/utils/playoffConfiguration';
import type { PlayoffConfiguration, PlayoffTeamCount } from '../../types/domain';
import type { PlayoffBracket, PlayoffMatchup } from '../../types/postseason';
import { PostseasonMatchup } from './PostseasonMatchup';

type PostseasonBracketViewProps = {
  bracket: PlayoffBracket;
  playoff: PlayoffConfiguration;
  hasTeams: boolean;
  headingLevel?: 'h1' | 'h2';
  onGameClick: (gameId: number) => void;
  onTeamClick: (teamName: string) => void;
};

const DesktopRound = ({
  label,
  matchups,
  onGameClick,
  onTeamClick,
}: {
  label: string;
  matchups: PlayoffMatchup[];
  onGameClick: (gameId: number) => void;
  onTeamClick: (teamName: string) => void;
}) => (
  <Box
    sx={{
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      gap: 2,
      minWidth: 0,
    }}
  >
    <Typography
      variant="overline"
      sx={{
        color: 'text.secondary',
        textAlign: 'center',
        letterSpacing: 1,
      }}
    >
      {label}
    </Typography>
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-around',
        gap: 2,
        flex: 1,
      }}
    >
      {matchups.map(matchup => (
        <Box
          key={matchup.id}
          sx={{
            position: 'relative',
            '&::after': {
              content: '""',
              position: 'absolute',
              top: '50%',
              right: -12,
              width: 12,
              borderTop: '1px solid',
              borderColor: 'divider',
            },
          }}
        >
          <PostseasonMatchup
            matchup={matchup}
            compact
            onGameClick={onGameClick}
            onTeamClick={onTeamClick}
          />
        </Box>
      ))}
    </Box>
  </Box>
);

const DesktopBracket = ({
  bracket,
  format,
  onGameClick,
  onTeamClick,
}: Pick<PostseasonBracketViewProps, 'bracket' | 'onGameClick' | 'onTeamClick'> & {
  format: PlayoffTeamCount;
}) => {
  const titleRound = bracket.rounds[bracket.rounds.length - 1];
  if (!titleRound) return null;
  const preliminary = bracket.rounds.slice(0, -1);
  const splitRound = (round: PlayoffBracket['rounds'][number], side: 'left' | 'right') => {
    const midpoint = round.matchups.length / 2;
    return {
      ...round,
      label: round.id === 'playoff_semifinal' ? 'Semifinal' : round.label,
      matchups: side === 'left' ? round.matchups.slice(0, midpoint) : round.matchups.slice(midpoint),
    };
  };
  const columns = [
    ...preliminary.map(round => splitRound(round, 'left')),
    titleRound,
    ...preliminary.slice().reverse().map(round => splitRound(round, 'right')),
  ];

  return (
    <Box sx={format === 2 ? { maxWidth: 520, mx: 'auto', py: 2 } : {
      display: 'grid',
      gridTemplateColumns: format === 4
        ? 'minmax(230px, 1fr) minmax(250px, 1.1fr) minmax(230px, 1fr)'
        : `repeat(${preliminary.length}, minmax(188px, 1fr)) minmax(210px, 1.1fr) repeat(${preliminary.length}, minmax(188px, 1fr))`,
      gap: format === 4 ? 2 : 1.5,
      minWidth: format === 4 ? 780 : 1390,
      minHeight: '100%',
      alignItems: format === 4 ? 'center' : undefined,
    }}>
      {columns.map(round => (
        <DesktopRound
          key={round.matchups[0]?.id ?? round.id}
          label={format === 2 ? 'National Championship' : round.label}
          matchups={round.matchups}
          onGameClick={onGameClick}
          onTeamClick={onTeamClick}
        />
      ))}
    </Box>
  );
};

export const PostseasonBracketView = (props: PostseasonBracketViewProps) => {
  const { rounds } = props.bracket;
  const format = props.playoff.teams;
  const byeCount = getPlayoffByeCount(format);
  const [activeRound, setActiveRound] = useState(rounds[0]?.id ?? '');

  useEffect(() => {
    setActiveRound(rounds[0]?.id ?? '');
  }, [rounds]);

  const selectedRound = rounds.find((round) => round.id === activeRound) ?? rounds[0];

  return (
    <Paper
      component="section"
      aria-label={`${format}-team playoff bracket`}
      variant="outlined"
      sx={{
        display: 'flex',
        flexDirection: 'column',
        flex: { lg: 1 },
        minHeight: { lg: 0 },
        overflow: { lg: 'hidden' },
      }}
    >
      <Box
        component="header"
        sx={{ px: 1.5, py: 0.75, flexShrink: 0, borderBottom: '1px solid', borderColor: 'divider' }}
      >
        <Typography component="div" variant="body2" color="text.secondary">
          <Box
            component={props.headingLevel ?? 'h2'}
            sx={{ display: 'inline', m: 0, font: 'inherit', fontWeight: 600, color: 'text.primary' }}
          >
            {format}-team playoff
          </Box>
          {` · ${describePlayoffRules(props.playoff)}`}
          {byeCount > 0 && ` · ${byeCount} first-round byes`}
        </Typography>
      </Box>
      {props.hasTeams && selectedRound && selectedRound.matchups.length > 0 ? (
        <>
          <Box sx={{ display: format === 24 ? 'none' : { xs: 'none', lg: 'block' }, flex: 1, minHeight: 0, overflow: 'auto', p: 1.5 }}>
            <DesktopBracket
              bracket={props.bracket}
              format={format}
              onGameClick={props.onGameClick}
              onTeamClick={props.onTeamClick}
            />
          </Box>
          <Box
            sx={{
              display: format === 24 ? 'flex' : { xs: 'flex', lg: 'none' },
              flexDirection: 'column',
              flex: { lg: 1 },
              minHeight: 0,
            }}
          >
            {rounds.length > 1 && (
              <Tabs
                value={selectedRound.id}
                onChange={(_, value: string) => setActiveRound(value)}
                variant="scrollable"
                scrollButtons="auto"
                selectionFollowsFocus
                aria-label="Playoff rounds"
                sx={{ flexShrink: 0, borderBottom: '1px solid', borderColor: 'divider' }}
              >
                {rounds.map((round) => (
                  <Tab key={round.id} value={round.id} label={round.label} />
                ))}
              </Tabs>
            )}
            <Box
              key={selectedRound.id}
              role="tabpanel"
              aria-label={selectedRound.label}
              tabIndex={0}
              sx={{
                display: 'grid',
                alignContent: 'start',
                gridAutoRows: 'max-content',
                gap: 1.25,
                p: 1.5,
                flex: { lg: 1 },
                minHeight: 0,
                overflowY: { lg: 'auto' },
              }}
            >
              {selectedRound.matchups.map(matchup => (
                <PostseasonMatchup
                  key={matchup.id}
                  matchup={matchup}
                  onGameClick={props.onGameClick}
                  onTeamClick={props.onTeamClick}
                />
              ))}
            </Box>
          </Box>
        </>
      ) : (
        <Box sx={{ p: 3, textAlign: 'center' }}>
          <Typography variant="subtitle1">No playoff bracket available</Typography>
          <Typography variant="body2" color="text.secondary">
            The bracket will appear when postseason teams are available.
          </Typography>
        </Box>
      )}
    </Paper>
  );
};
