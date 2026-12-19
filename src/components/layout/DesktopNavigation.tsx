import {
  AppBar,
  Box,
  Button,
  Divider,
  Menu,
  MenuItem,
  Toolbar,
  Typography,
} from '@mui/material';
import { useState, type MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppHeaderIdentity, AppUtilityLinks } from './AppHeaderLinks';
import { OffseasonFlowNavigation } from './OffseasonFlowNavigation';
import { SeasonProgressDesktop } from './SeasonProgressNavigation';
import type { OffseasonStage, PreseasonStage } from '../../types/domain';
import { PreseasonNavigation } from './PreseasonNavigation';
import {
  isGroupActive,
  isPathActive,
  type NavigationItem,
  type NavigationGroup,
  type NavigationModel,
} from './navigation';
import { getCalendarLabel, type LeagueCalendarModel } from './leagueCalendar';

interface DesktopNavigationProps {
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

const navButtonSx = (active: boolean) => ({
  minWidth: 'auto',
  px: 1.5,
  minHeight: 36,
  py: 0.5,
  borderRadius: 0,
  borderBottom: '2px solid',
  borderBottomColor: active ? 'primary.main' : 'transparent',
  color: active ? 'primary.main' : 'text.primary',
  backgroundColor: active ? 'action.selected' : 'transparent',
  '&:hover': {
    backgroundColor: 'action.hover',
  },
});

const DesktopNavigation = ({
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
}: DesktopNavigationProps) => {
  const navigate = useNavigate();
  const [menuAnchors, setMenuAnchors] = useState<Record<string, HTMLElement | null>>({});

  const openMenu = (groupId: string) => (event: MouseEvent<HTMLElement>) => {
    setMenuAnchors((previous) => ({ ...previous, [groupId]: event.currentTarget }));
  };

  const closeMenu = (groupId: string) => {
    setMenuAnchors((previous) => ({ ...previous, [groupId]: null }));
  };

  const navigateFromMenu = (path: string, groupId: string) => {
    navigate(path);
    closeMenu(groupId);
  };

  const renderDirectItem = (item: NavigationItem) => {
    const active = isPathActive(currentPath, item);
    return (
      <Button
        key={item.path}
        color="inherit"
        onClick={() => navigate(item.path)}
        aria-current={active ? 'page' : undefined}
        sx={navButtonSx(active)}
      >
        {item.label}
      </Button>
    );
  };

  const renderGroup = (group: NavigationGroup) => {
    const active = isGroupActive(currentPath, group);
    const open = Boolean(menuAnchors[group.id]);
    const menuId = `desktop-${group.id}-menu`;

    return (
      <Box key={group.id}>
        <Button
          color="inherit"
          onClick={openMenu(group.id)}
          aria-controls={open ? menuId : undefined}
          aria-expanded={open ? 'true' : undefined}
          aria-haspopup="menu"
          sx={navButtonSx(active)}
        >
          {group.desktopLabel}
        </Button>
        <Menu
          id={menuId}
          anchorEl={menuAnchors[group.id]}
          open={open}
          onClose={() => closeMenu(group.id)}
          slotProps={{
            paper: {
              elevation: 1,
              sx: {
                mt: 0.75,
                minWidth: 180,
                maxHeight: 420,
                border: '1px solid',
                borderColor: 'divider',
              },
            },
          }}
        >
          {group.items.map((item) => {
            const itemActive = isPathActive(currentPath, item);
            return (
              <MenuItem
                key={`${group.id}:${item.path}`}
                selected={itemActive}
                onClick={() => navigateFromMenu(item.path, group.id)}
                aria-current={itemActive ? 'page' : undefined}
              >
                {item.label}
              </MenuItem>
            );
          })}
        </Menu>
      </Box>
    );
  };

  return (
    <AppBar
      component="div"
      position="static"
      color="default"
      elevation={0}
      sx={{
        display: { xs: 'none', lg: 'block' },
        backgroundColor: 'background.paper',
        color: 'text.primary',
        borderBottom: '1px solid',
        borderColor: 'divider',
      }}
    >
      <Toolbar
        sx={{ minHeight: '48px !important', gap: 1, px: 3 }}
      >
        <AppHeaderIdentity teamName={teamName} />
        {calendar.kind === 'season' ? (
          <>
            <Box sx={{ flex: 1, minWidth: 0 }} />
            <Typography
              variant="body2"
              sx={{ flexShrink: 0, whiteSpace: 'nowrap', fontWeight: 700 }}
            >
              {calendar.year} {getCalendarLabel(calendar)}
            </Typography>
            <Divider orientation="vertical" flexItem sx={{ my: 1 }} />
            <SeasonProgressDesktop
              calendar={calendar}
              advancing={advancing}
              disabled={advanceDisabled}
              onAdvanceToWeek={onAdvanceToWeek}
              onOpenSummary={onOpenSummary}
            />
            <Button
              variant="outlined"
              size="small"
              onClick={onLiveSim}
              disabled={advancing}
              sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}
            >
              Live Sim
            </Button>
          </>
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

        <Divider orientation="vertical" flexItem sx={{ my: 1 }} />
        <AppUtilityLinks inDynasty disabled={advancing} />
      </Toolbar>
      <Divider />
      <Toolbar
        component="nav"
        aria-label="Primary navigation"
        sx={{ minHeight: '36px !important', px: 3, gap: 0.25 }}
      >
        {model.entries.map(entry =>
          entry.type === 'group' ? renderGroup(entry) : renderDirectItem(entry)
        )}
      </Toolbar>
    </AppBar>
  );
};

export default DesktopNavigation;
