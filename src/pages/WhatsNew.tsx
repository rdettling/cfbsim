import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { Box, Button, FormControl, InputLabel, ListItemButton, NativeSelect, Paper, Stack, Typography } from '@mui/material';
import { useEffect } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { DynastyInfoLayout } from '../components/layout/DynastyInfoLayout';
import { PublicPageLayout } from '../components/layout/PublicPageLayout';
import { ROUTES } from '../constants/routes';

const releases = [
  { date: '2026-12-18', notes: 'Added the ability to redshirt players.' },
];

const releaseDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });

const WhatsNewWorkspace = ({ returnPath }: { returnPath?: string }) => {
  const [params, setParams] = useSearchParams();
  const release = releases.find(entry => entry.date === params.get('release')) ?? releases[0];

  return (
    <Box sx={{ flex: { lg: 1 }, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Stack direction="row" spacing={1.5} useFlexGap sx={{
        alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', flexShrink: 0,
      }}>
        <Typography component="h1" variant="h5">What’s New</Typography>
        {returnPath && <Button component={RouterLink} to={returnPath} variant="outlined" size="small">Back to dynasty</Button>}
      </Stack>

      <FormControl variant="standard" fullWidth sx={{ display: { lg: 'none' } }}>
        <InputLabel htmlFor="release-date">Release date</InputLabel>
        <NativeSelect value={release.date} inputProps={{ id: 'release-date' }}
          onChange={event => setParams({ release: event.target.value })}>
          {releases.map(({ date }) => <option key={date} value={date}>{releaseDate.format(new Date(date))}</option>)}
        </NativeSelect>
      </FormControl>

      <Box sx={{
        flex: { lg: 1 }, minHeight: 0, display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: '248px minmax(0, 1fr)' },
        gridTemplateRows: { lg: 'minmax(0, 1fr)' }, gap: 1.5,
      }}>
        <Paper component="nav" aria-label="Release dates" variant="outlined" sx={{
          display: { xs: 'none', lg: 'block' }, overflowY: 'auto', minHeight: 0, p: 1.25,
        }}>
          {releases.map(({ date }) => (
            <ListItemButton key={date} component={RouterLink} to={{ search: `?release=${date}` }}
              selected={date === release.date} aria-current={date === release.date ? 'page' : undefined}
              sx={{ minHeight: 36, borderRadius: 1, px: 1.25, py: 0.5, justifyContent: 'space-between', gap: 1 }}>
              <Typography component="time" dateTime={date} variant="body2" sx={{ fontWeight: date === release.date ? 700 : 500 }}>
                {releaseDate.format(new Date(date))}
              </Typography>
              <ChevronRightIcon fontSize="small" sx={{ flexShrink: 0, color: date === release.date ? 'primary.main' : 'text.secondary' }} />
            </ListItemButton>
          ))}
        </Paper>

        <Paper key={release.date} component="article" aria-labelledby="release-notes-title" tabIndex={0}
          variant="outlined" sx={{ minWidth: 0, minHeight: 0, overflowY: { lg: 'auto' } }}>
          <Box sx={{ px: { xs: 2, sm: 3 }, py: { xs: 2, sm: 2.5 }, borderBottom: 1, borderColor: 'divider' }}>
            <Typography component="h2" variant="h5" id="release-notes-title">
              <time dateTime={release.date}>{releaseDate.format(new Date(release.date))}</time>
            </Typography>
          </Box>
          <Typography sx={{ px: { xs: 2, sm: 3 }, py: { xs: 2, sm: 2.5 } }}>{release.notes}</Typography>
        </Paper>
      </Box>
    </Box>
  );
};

const WhatsNew = ({ inDynasty = false }: { inDynasty?: boolean }) => {
  useEffect(() => {
    document.title = 'What’s New | CFB Sim';
    return () => { document.title = 'CFBSim'; };
  }, []);

  return inDynasty ? (
    <DynastyInfoLayout publicPath={ROUTES.WHATS_NEW}>
      {returnPath => <WhatsNewWorkspace returnPath={returnPath} />}
    </DynastyInfoLayout>
  ) : (
    <PublicPageLayout>
      <WhatsNewWorkspace />
    </PublicPageLayout>
  );
};

export default WhatsNew;
