import { Box, Paper, Stack, Tab, Tabs, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { FOOTBALL_FIELD_ASPECT_RATIO, FOOTBALL_FIELD_MAX_WIDTH } from '../game/FootballField';

export type GameSimDetail = 'probability' | 'drives';

type GameSimWorkspaceProps = {
  isDesktop: boolean;
  scoreboard: ReactNode;
  activeDetail: GameSimDetail;
  onDetailChange: (detail: GameSimDetail) => void;
  field: ReactNode;
  probability: ReactNode;
  drives: ReactNode;
  coachPanel: ReactNode;
  situationLabel: string;
  driveNumber: number;
  lastPlayText: string;
  scoreAnnouncement: string;
};

const GameSimWorkspace = ({
  isDesktop,
  scoreboard,
  activeDetail,
  onDetailChange,
  field,
  probability,
  drives,
  coachPanel,
  situationLabel,
  driveNumber,
  lastPlayText,
  scoreAnnouncement,
}: GameSimWorkspaceProps) => {
  const controls = (
    <Box
      component="aside"
      aria-label="Coaching controls"
      sx={{
        minWidth: 0,
        minHeight: 0,
        width: '100%',
        overflowY: { xs: 'visible', lg: 'auto' },
        maxHeight: { lg: 'min(42dvh, 290px)' },
        overscrollBehaviorY: { lg: 'contain' },
        scrollbarWidth: 'thin',
      }}
    >
      {coachPanel}
    </Box>
  );

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: 'minmax(0, 1fr)',
          lg: 'minmax(0, 1fr) minmax(330px, 32%)',
        },
        gridTemplateRows: { lg: 'minmax(0, 1fr)' },
        gap: 1.25,
        minHeight: 0,
        height: { xs: 'auto', lg: '100%' },
        overflow: { xs: 'visible', lg: 'hidden' },
        alignItems: 'stretch',
      }}
    >
      <Box sx={{
        display: 'grid',
        gridTemplateRows: { lg: 'minmax(0, 1fr) auto' },
        gap: 1.25,
        minWidth: 0,
        minHeight: 0,
      }}>
        <Box sx={{
          display: { xs: 'contents', lg: 'grid' },
          gridTemplateRows: 'auto minmax(0, 1fr)',
          minHeight: 0,
          overflow: 'hidden',
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 1,
          bgcolor: 'background.paper',
        }}>
          {scoreboard}
          <Box
            component="section"
            id="live-sim-field-panel"
            role="region"
            aria-label="Field"
            sx={{
              display: 'flex',
              flexDirection: 'column',
              minWidth: 0,
              minHeight: 0,
              overflow: 'hidden',
              border: { xs: '1px solid', lg: 0 },
              borderColor: 'divider',
              borderRadius: 1,
              backgroundColor: 'background.paper',
            }}
          >
            <Stack spacing={1} sx={{
              p: { xs: 1, sm: 1.25 },
              flex: 1,
              minHeight: 0,
              justifyContent: { lg: 'center' },
            }}>
              <Box sx={{
                display: 'grid',
                placeItems: 'center',
                width: '100%',
                maxWidth: FOOTBALL_FIELD_MAX_WIDTH,
                alignSelf: 'center',
                minHeight: 0,
                aspectRatio: { lg: FOOTBALL_FIELD_ASPECT_RATIO },
                containerType: { lg: 'size' },
              }}>
                {field}
              </Box>
              <Box
                component="section"
                aria-label="Current game status"
                aria-live="polite"
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(0, 1fr) auto',
                  columnGap: 1,
                  rowGap: 0.15,
                  px: 1,
                  py: 0.65,
                  minWidth: 0,
                  flexShrink: 0,
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1,
                  backgroundColor: 'action.hover',
                }}
              >
                <Typography
                  variant="subtitle2"
                  sx={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                >
                  {situationLabel}
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary', flexShrink: 0 }}>
                  Drive {driveNumber}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    gridColumn: '1 / -1',
                    minWidth: 0,
                    minHeight: { xs: '2lh', lg: 0 },
                    overflow: 'hidden',
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    color: 'text.secondary',
                  }}
                >
                  <Box component="span" sx={{ fontWeight: 700, color: 'text.primary' }}>
                    Previous play:
                  </Box>{' '}
                  {lastPlayText || 'No plays yet'}
                </Typography>
                <Box component="span" sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)' }}>
                  {scoreAnnouncement}
                </Box>
              </Box>
            </Stack>
          </Box>

        </Box>
        {controls}
      </Box>

      <Paper
        component="section"
        variant="outlined"
        aria-label="Game details"
        sx={{
          display: { xs: 'flex', lg: 'grid' },
          gridTemplateRows: { lg: 'auto minmax(0, 1fr)' },
          gap: { lg: 1.25 },
          border: { lg: 0 },
          bgcolor: { lg: 'transparent' },
          flexDirection: 'column',
          minHeight: 0,
          overflow: 'hidden',
        }}
      >
        {!isDesktop && (
          <Tabs
            value={activeDetail}
            onChange={(_, detail: GameSimDetail) => onDetailChange(detail)}
            variant="fullWidth"
            selectionFollowsFocus
            aria-label="Game details"
            sx={{
              minHeight: 42,
              flexShrink: 0,
              borderBottom: '1px solid',
              borderColor: 'divider',
            }}
          >
            <Tab
              id="live-sim-probability-tab"
              aria-controls="live-sim-probability-panel"
              value="probability"
              label="Win probability"
              sx={{ minHeight: 42 }}
            />
            <Tab
              id="live-sim-drives-tab"
              aria-controls="live-sim-drives-panel"
              value="drives"
              label="Drives"
              sx={{ minHeight: 42 }}
            />
          </Tabs>
        )}

        <Box
          component="section"
          id="live-sim-probability-panel"
          role={isDesktop ? 'region' : 'tabpanel'}
          aria-label={isDesktop ? 'Win probability' : undefined}
          aria-labelledby={isDesktop ? undefined : 'live-sim-probability-tab'}
          hidden={!isDesktop && activeDetail !== 'probability'}
          sx={{
            minWidth: 0,
            border: { lg: '1px solid' },
            borderColor: 'divider',
            borderRadius: { lg: 1 },
            backgroundColor: 'background.paper',
          }}
        >
          <Box sx={{ px: 1.5, pt: 1.25, pb: 0.75 }}>
            {isDesktop && (
              <Typography component="h2" variant="subtitle2" sx={{ pr: 5 }}>Win probability</Typography>
            )}
            {probability}
          </Box>
        </Box>

        <Box
          component="section"
          id="live-sim-drives-panel"
          role={isDesktop ? 'region' : 'tabpanel'}
          aria-label={isDesktop ? 'Drives' : undefined}
          aria-labelledby={isDesktop ? undefined : 'live-sim-drives-tab'}
          hidden={!isDesktop && activeDetail !== 'drives'}
          sx={{
            display: { xs: activeDetail === 'drives' ? 'flex' : 'none', lg: 'flex' },
            flexDirection: 'column',
            minWidth: 0,
            minHeight: 0,
            height: { lg: '100%' },
            maxHeight: {
              xs: 'min(40dvh, 340px)',
              sm: 'min(48dvh, 480px)',
              lg: 'none',
            },
            overflow: 'hidden',
            border: { xs: 0, lg: '1px solid' },
            borderColor: { lg: 'divider' },
            borderRadius: { lg: 1 },
            backgroundColor: 'background.paper',
          }}
        >
          <Box
            component="section"
            aria-label="Drive history"
            tabIndex={0}
            sx={{
              minHeight: 0,
              flex: 1,
              overflowY: 'auto',
              overscrollBehaviorY: 'contain',
              scrollbarWidth: 'thin',
              p: { xs: 1, sm: 1.25 },
            }}
          >
            {drives}
          </Box>
        </Box>
      </Paper>
    </Box>
  );
};

export default GameSimWorkspace;
