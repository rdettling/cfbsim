import { Box, Paper, Stack, Tab, Tabs, Typography, useTheme } from '@mui/material';
import useMediaQuery from '@mui/material/useMediaQuery';
import type { ReactNode } from 'react';

export type GameSimDetail = 'probability' | 'drives';

type GameSimWorkspaceProps = {
  activeDetail: GameSimDetail;
  onDetailChange: (detail: GameSimDetail) => void;
  field: ReactNode;
  probability: ReactNode;
  drives: ReactNode;
  coachPanel: ReactNode;
  situationLabel: string;
  driveNumber: number;
  lastPlayText: string;
};

const GameSimWorkspace = ({
  activeDetail,
  onDetailChange,
  field,
  probability,
  drives,
  coachPanel,
  situationLabel,
  driveNumber,
  lastPlayText,
}: GameSimWorkspaceProps) => {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('lg'));

  const controls = (
    <Box
      component="aside"
      aria-label="Coaching controls"
      sx={{
        gridArea: 'coach',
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
        gridTemplateRows: { lg: 'auto minmax(0, 1fr) auto' },
        gridTemplateAreas: {
          xs: '"field" "coach" "details"',
          lg: '"field probability" "field drives" "coach drives"',
        },
        gap: 1.25,
        minHeight: 0,
        height: { xs: 'auto', lg: '100%' },
        overflow: { xs: 'visible', lg: 'hidden' },
        alignItems: 'stretch',
      }}
    >
      <Box
        component="section"
        id="live-sim-field-panel"
        role="region"
        aria-label="Field"
        sx={{
          gridArea: 'field',
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
          minHeight: 0,
          containerType: { lg: 'size' },
          overflow: 'hidden',
          border: '1px solid',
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
            minHeight: 0,
            '& > *': { width: { lg: 'min(100%, max(0px, calc((100cqh - 104px) * 120 / 53)))' } },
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
          </Box>
        </Stack>
      </Box>

      {controls}

      <Paper
        component="section"
        variant="outlined"
        aria-label="Game details"
        sx={{
          gridArea: { xs: 'details' },
          display: { xs: 'flex', lg: 'contents' },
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
            gridArea: { lg: 'probability' },
            minWidth: 0,
            border: { lg: '1px solid' },
            borderColor: 'divider',
            borderRadius: { lg: 1 },
            backgroundColor: 'background.paper',
          }}
        >
          <Box sx={{ px: 1.5, pt: 1.25, pb: 0.75 }}>
            {isDesktop && (
              <Typography component="h2" variant="subtitle2">Win probability</Typography>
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
            gridArea: { lg: 'drives' },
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
          {isDesktop && (
            <Typography
              component="h2"
              variant="subtitle2"
              sx={{ px: 1.5, py: 1.25, borderBottom: '1px solid', borderColor: 'divider' }}
            >
              Drives
            </Typography>
          )}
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
