import { useState, type ReactNode } from 'react';
import { Box, Paper, Tab, Tabs, Typography, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import type { RatingsStatsPageData } from '../../types/pages';
import { PlayerRatingsTable, PrestigeTable, TeamRatingsTable } from './RatingsTables';

const sections = [
  { id: 'prestige', tab: 'Prestige', title: 'Recruiting Stars by Prestige' },
  { id: 'players', tab: 'Players', title: 'Player Ratings by Recruiting Stars' },
  { id: 'teams', tab: 'Teams', title: 'Team Ratings' },
] as const;

type RatingsSection = typeof sections[number]['id'];

const RatingsPanel = ({
  section,
  children,
  desktop,
  active,
}: {
  section: typeof sections[number];
  children: ReactNode;
  desktop: boolean;
  active: boolean;
}) => (
  <Paper
    component="section"
    variant="outlined"
    role={desktop ? undefined : 'tabpanel'}
    id={`ratings-panel-${section.id}`}
    aria-labelledby={desktop ? `ratings-heading-${section.id}` : `ratings-tab-${section.id}`}
    tabIndex={desktop ? undefined : 0}
    hidden={!desktop && !active}
    sx={{
      gridArea: { lg: section.id },
      display: desktop || active ? 'flex' : 'none',
      flexDirection: 'column',
      minWidth: 0,
      minHeight: 0,
      overflow: 'hidden',
    }}
  >
    <Box
      sx={{
        px: { xs: 1.5, sm: 2 },
        py: 1.25,
        borderBottom: '1px solid',
        borderColor: 'divider',
        flexShrink: 0,
      }}
    >
      <Typography id={`ratings-heading-${section.id}`} component="h2" variant="h6" sx={{ fontSize: '1.0625rem' }}>
        {section.title}
      </Typography>
    </Box>
    <Box
      role={desktop ? 'group' : undefined}
      aria-label={desktop ? `${section.title} table` : undefined}
      tabIndex={desktop ? 0 : undefined}
      sx={{
        minHeight: 0,
        overflow: { lg: 'auto' },
        '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 },
      }}
    >
      {children}
    </Box>
  </Paper>
);

export const RatingsWorkspace = ({
  data,
  onTeamClick,
}: {
  data: RatingsStatsPageData;
  onTeamClick: (teamName: string) => void;
}) => {
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('lg'));
  const [active, setActive] = useState<RatingsSection>('prestige');

  return (
    <Box
      sx={{
        display: 'grid',
        gap: 1.5,
        flex: { lg: 1 },
        minHeight: 0,
        gridTemplateAreas: { lg: '"prestige teams" "players teams"' },
        gridTemplateColumns: { lg: 'minmax(0, 1.65fr) minmax(0, 1fr)' },
        gridTemplateRows: { lg: 'fit-content(56%) minmax(0, 1fr)' },
        alignItems: { lg: 'start' },
        '& > section': { maxHeight: { lg: '100%' } },
        '& > #ratings-panel-teams': { alignSelf: { lg: 'stretch' } },
      }}
    >
      {!desktop && (
        <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
          <Tabs
            value={active}
            onChange={(_, next: RatingsSection) => setActive(next)}
            aria-label="Ratings views"
            variant="fullWidth"
            selectionFollowsFocus
          >
            {sections.map(section => (
              <Tab
                key={section.id}
                id={`ratings-tab-${section.id}`}
                aria-controls={`ratings-panel-${section.id}`}
                label={section.tab}
                value={section.id}
                sx={{ minWidth: 0, px: 1, textTransform: 'none' }}
              />
            ))}
          </Tabs>
        </Paper>
      )}
      <RatingsPanel
        section={sections[0]}
        desktop={desktop}
        active={active === 'prestige'}
      >
        <PrestigeTable rows={data.prestige_stars_table} />
      </RatingsPanel>
      <RatingsPanel
        section={sections[1]}
        desktop={desktop}
        active={active === 'players'}
      >
        <PlayerRatingsTable totals={data.total_star_counts} />
      </RatingsPanel>
      <RatingsPanel
        section={sections[2]}
        desktop={desktop}
        active={active === 'teams'}
      >
        <TeamRatingsTable teams={data.teams} userTeam={data.team?.name} onTeamClick={onTeamClick} />
      </RatingsPanel>
    </Box>
  );
};
