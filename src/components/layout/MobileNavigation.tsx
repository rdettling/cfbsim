import { AppBar, Divider, IconButton, Stack, Toolbar } from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import { useState } from 'react';
import { AppHeaderIdentity, AppUtilityLinks } from './AppHeaderLinks';
import MobileNavigationDrawer from './MobileNavigationDrawer';
import { OffseasonFlowNavigation } from './OffseasonFlowNavigation';
import { SeasonProgressMobile } from './SeasonProgressMobile';
import type { OffseasonStage, PreseasonStage } from '../../types/domain';
import { PreseasonNavigation } from './PreseasonNavigation';
import type { NavigationModel } from './navigation';
import type { LeagueCalendarModel } from './leagueCalendar';

interface MobileNavigationProps {
  teamName: string;
  model: NavigationModel;
  currentPath: string;
  calendar: LeagueCalendarModel;
  onLiveSim: () => void;
  advancing: boolean;
  advanceDisabled: boolean;
  onSelectOffseasonStage: (stage: OffseasonStage) => void;
  onEnterPreseason: () => void;
  onSelectPreseasonStep: (stage: PreseasonStage) => void;
  onStartSeason: () => void;
  onAdvanceToWeek: (targetWeek: number) => void;
  onOpenSummary: () => void;
}

const MobileNavigation = ({
  teamName,
  model,
  currentPath,
  calendar,
  onLiveSim,
  advancing,
  advanceDisabled,
  onSelectOffseasonStage,
  onEnterPreseason,
  onSelectPreseasonStep,
  onStartSeason,
  onAdvanceToWeek,
  onOpenSummary,
}: MobileNavigationProps) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerId = 'application-navigation-drawer';

  return (
    <AppBar
      component="div"
      position="static"
      color="default"
      elevation={0}
      sx={{
        display: { xs: 'block', lg: 'none' },
        backgroundColor: 'background.paper',
        color: 'text.primary',
        borderBottom: '1px solid',
        borderColor: 'divider',
      }}
    >
      <Toolbar sx={{ minHeight: '48px !important', gap: 0.5, px: { xs: 1.5, sm: 2 } }}>
        <IconButton
          edge="start"
          aria-label="Open navigation"
          aria-controls={drawerId}
          aria-expanded={drawerOpen}
          onClick={() => setDrawerOpen(true)}
        >
          <MenuIcon />
        </IconButton>

        <AppHeaderIdentity teamName={teamName} />
        <Stack sx={{ flex: 1 }} />
        <AppUtilityLinks inDynasty disabled={advancing} />
      </Toolbar>
      <Divider />
      <Stack
        direction="row"
        spacing={1.5}
        sx={{
          alignItems: 'center',
          justifyContent: 'space-between',
          minHeight: 48,
          px: { xs: 2, sm: 2.5 },
          py: 0.75,
        }}
      >
        {calendar.kind === 'season' ? (
          <SeasonProgressMobile
            calendar={calendar}
            advancing={advancing}
            disabled={advanceDisabled}
            onAdvanceToWeek={onAdvanceToWeek}
            onOpenSummary={onOpenSummary}
          />
        ) : calendar.kind === 'preseason' ? (
          <PreseasonNavigation
            calendar={calendar}
            disabled={advancing || advanceDisabled}
            onSelectStep={onSelectPreseasonStep}
            onStartSeason={onStartSeason}
          />
        ) : (
          <OffseasonFlowNavigation
            calendar={calendar}
            advancing={advancing}
            disabled={advanceDisabled}
            onSelectStage={onSelectOffseasonStage}
            onEnterPreseason={onEnterPreseason}
          />
        )}
      </Stack>
      <MobileNavigationDrawer
        id={drawerId}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        teamName={teamName}
        model={model}
        currentPath={currentPath}
        calendar={calendar}
        onLiveSim={onLiveSim}
        actionsDisabled={advancing}
      />
    </AppBar>
  );
};

export default MobileNavigation;
