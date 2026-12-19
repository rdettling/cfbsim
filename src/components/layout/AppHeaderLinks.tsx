import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
import { Box, Button, IconButton, Menu, MenuItem, Stack, Tooltip, Typography } from '@mui/material';
import { useId, useState } from 'react';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import { getVersionedStaticAssetUrl } from '../../constants/staticAssets';
import { TeamLogo } from '../team/TeamLogo';

export const AppHeaderIdentity = ({ teamName }: { teamName?: string }) => {
  const label = teamName ?? 'CFB Sim';

  return (
    <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', minWidth: 0 }}>
      <Box sx={{ flexShrink: 0, display: 'flex' }}>
        {teamName ? <TeamLogo name={teamName} size={28} /> : (
          <Box component="img" src={getVersionedStaticAssetUrl('/logos/football.webp')}
            alt="" sx={{ width: 28, height: 28, objectFit: 'contain' }} />
        )}
      </Box>
      <Typography variant="body2" noWrap title={label} sx={{ fontWeight: 700 }}>{label}</Typography>
    </Stack>
  );
};

export const AppUtilityLinks = ({ disabled = false, inDynasty = false }: {
  disabled?: boolean;
  inDynasty?: boolean;
}) => {
  const infoLinks = [
    { path: inDynasty ? ROUTES.DYNASTY_WHATS_NEW : ROUTES.WHATS_NEW, label: 'What’s New' },
    { path: inDynasty ? ROUTES.DYNASTY_ABOUT : ROUTES.ABOUT, label: 'About and how to play' },
    { path: ROUTES.FEEDBACK, label: 'Feedback' },
  ];
  const { pathname } = useLocation();
  const menuId = useId();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const close = () => setAnchor(null);
  const onHome = pathname === ROUTES.HOME;
  const onInfoPage = infoLinks.some(({ path }) => path === pathname);

  return (
    <Stack component="nav" aria-label="App utilities" direction="row" spacing={0.5}
      sx={{ flexShrink: 0, alignItems: 'center' }}>
      <Tooltip title="Home">
        <span>
          <IconButton component={RouterLink} to={ROUTES.HOME} aria-label="Home"
            aria-current={onHome ? 'page' : undefined} disabled={disabled}
            sx={{ p: 1, color: 'primary.main', bgcolor: onHome ? 'action.selected' : undefined }}>
            <HomeOutlinedIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
      <Button size="small" disabled={disabled} endIcon={<ExpandMoreIcon />}
        onClick={event => setAnchor(event.currentTarget)}
        aria-haspopup="menu" aria-expanded={Boolean(anchor)} aria-controls={anchor ? menuId : undefined}
        sx={{ minWidth: 0, whiteSpace: 'nowrap', bgcolor: onInfoPage ? 'action.selected' : undefined }}>
        Info
      </Button>
      <Menu open={Boolean(anchor)} anchorEl={anchor} onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          list: { id: menuId, 'aria-label': 'Info' },
          paper: { elevation: 1, sx: { mt: 0.5, border: '1px solid', borderColor: 'divider' } },
        }}>
        {infoLinks.map(({ path, label }) => (
          <MenuItem key={path} component={RouterLink} to={path} onClick={close}
            selected={pathname === path} aria-current={pathname === path ? 'page' : undefined}>
            {label}
          </MenuItem>
        ))}
      </Menu>
    </Stack>
  );
};
