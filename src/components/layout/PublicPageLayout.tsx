import type { ReactNode } from 'react';
import { Box, Container, Typography } from '@mui/material';
import { AppHeaderIdentity, AppUtilityLinks } from './AppHeaderLinks';

export const PublicPageLayout = ({
  title,
  description,
  navigationDisabled = false,
  mobileViewportConstrained = false,
  children,
}: {
  title?: string;
  description?: string;
  navigationDisabled?: boolean;
  mobileViewportConstrained?: boolean;
  children: ReactNode;
}) => {
  return (
    <Box sx={{
      minHeight: '100dvh',
      height: { xs: mobileViewportConstrained ? '100dvh' : 'auto', lg: '100dvh' },
      overflow: { xs: mobileViewportConstrained ? 'hidden' : 'visible', lg: 'hidden' },
      display: 'flex', flexDirection: 'column',
    }}>
      <Box component="header" sx={{
        flexShrink: 0, bgcolor: 'background.paper',
        borderTop: '3px solid', borderTopColor: 'primary.main',
        borderBottom: '1px solid', borderBottomColor: 'divider',
      }}>
        <Container maxWidth={false} sx={{
          minHeight: 48, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          gap: 0.5, px: { xs: 1.5, sm: 2, lg: 3 },
        }}>
          <AppHeaderIdentity />
          <AppUtilityLinks disabled={navigationDisabled} />
        </Container>
      </Box>
      <Container component="main" maxWidth="xl" sx={{
        flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column',
        gap: 2, py: 2,
      }}>
        {title && (
          <Box sx={{ flexShrink: 0 }}>
            <Typography component="h1" variant="h5">{title}</Typography>
            {description && <Typography color="text.secondary" sx={{ mt: 0.5 }}>{description}</Typography>}
          </Box>
        )}
        {children}
      </Container>
    </Box>
  );
};
