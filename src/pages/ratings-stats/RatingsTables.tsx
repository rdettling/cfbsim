import { Fragment, type ReactNode } from 'react';
import { Box, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { TeamLink } from '../../components/team/TeamLink';
import { TeamLogo } from '../../components/team/TeamLogo';
import type { RatingsStatsPageData } from '../../types/pages';
import type { PrestigeStarsRow, StarRating } from '../../types/stats';

const stars: StarRating[] = [5, 4, 3, 2, 1];

const desktopCell = { display: { xs: 'none', sm: 'table-cell' } };

const RatingsTable = ({
  label,
  compact,
  children,
}: {
  label: string;
  compact?: boolean;
  children: ReactNode;
}) => (
  <Table
    size="small"
    stickyHeader
    aria-label={label}
    sx={{
      '& .MuiTableCell-root': { px: { xs: 0.5, sm: 1, xl: 1.5 } },
      '& .MuiTableCell-root:first-of-type': { pl: { xs: 1, sm: 2 } },
      '& .MuiTableCell-root:last-child': { pr: { xs: 1, sm: 2 } },
      '& .MuiTableCell-head': {
        bgcolor: 'background.default',
        color: 'text.secondary',
        fontSize: '0.75rem',
        lineHeight: 1.25,
        py: 1,
      },
      '& .MuiTableCell-body': { fontSize: { xs: '0.8125rem', sm: '0.875rem' }, py: compact ? 0.5 : 1 },
      '& > tbody > tr:last-child > *': { borderBottom: 0 },
    }}
  >
    {children}
  </Table>
);

const EmptyTable = ({ children }: { children: ReactNode }) => (
  <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>{children}</Typography>
);

export const PrestigeTable = ({ rows }: { rows: PrestigeStarsRow[] }) => {
  if (!rows.length) return <EmptyTable>No prestige data available.</EmptyTable>;

  return (
    <RatingsTable label="Recruiting star distribution by prestige" compact>
      <TableHead>
        <TableRow>
          <TableCell scope="col">Prestige</TableCell>
          <TableCell scope="col" align="right" sx={desktopCell}>Teams</TableCell>
          <TableCell scope="col" align="right" sx={desktopCell}>Avg. team rating</TableCell>
          <TableCell scope="col" align="right" sx={desktopCell}>Avg. stars</TableCell>
          {stars.map(star => (
            <TableCell key={star} scope="col" align="right" aria-label={`${star}-star share`}>
              {star}★
            </TableCell>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.slice().reverse().map(row => (
          <Fragment key={row.prestige}>
            <TableRow sx={{ '& > .MuiTableCell-root': { borderBottomWidth: { xs: 0, sm: 1 } } }}>
              <TableCell component="th" scope="row" sx={{ fontWeight: 600 }}>{row.prestige}</TableCell>
              <TableCell align="right" sx={desktopCell}>{row.team_count}</TableCell>
              <TableCell align="right" sx={desktopCell}>{row.avg_rating.toFixed(1)}</TableCell>
              <TableCell align="right" sx={desktopCell}>{row.average_stars.toFixed(2)}</TableCell>
              {stars.map(star => (
                <TableCell key={star} align="right" sx={{ whiteSpace: 'nowrap' }}>
                  {row.star_percentages[star].toFixed(1)}%
                  <Box aria-hidden="true" sx={{ height: 3, mt: 0.25, maxWidth: 64, ml: 'auto', bgcolor: 'action.hover' }}>
                    <Box sx={{ width: `${row.star_percentages[star]}%`, height: '100%', bgcolor: 'primary.main' }} />
                  </Box>
                </TableCell>
              ))}
            </TableRow>
            <TableRow sx={{ display: { sm: 'none' } }}>
              <TableCell colSpan={6}>
                <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', columnGap: 1.25, rowGap: 0.25 }}>
                  <Typography variant="caption" color="text.secondary">{row.team_count} teams</Typography>
                  <Typography variant="caption" color="text.secondary">Avg. team rating {row.avg_rating.toFixed(1)}</Typography>
                  <Typography variant="caption" color="text.secondary">Avg. stars {row.average_stars.toFixed(2)}</Typography>
                </Stack>
              </TableCell>
            </TableRow>
          </Fragment>
        ))}
      </TableBody>
    </RatingsTable>
  );
};

const ratingColumns = [
  { label: 'Current', key: 'avg_ratings' },
  { label: 'Fr', key: 'avg_ratings_fr', name: 'Freshman' },
  { label: 'So', key: 'avg_ratings_so', name: 'Sophomore' },
  { label: 'Jr', key: 'avg_ratings_jr', name: 'Junior' },
  { label: 'Sr', key: 'avg_ratings_sr', name: 'Senior' },
] as const;

export const PlayerRatingsTable = ({ totals }: { totals: RatingsStatsPageData['total_star_counts'] }) => (
  <RatingsTable label="Player rating averages by recruiting stars and class year" compact>
    <TableHead>
      <TableRow>
        <TableCell scope="col">Stars</TableCell>
        <TableCell scope="col" align="right">Players</TableCell>
        {ratingColumns.map(column => (
          <TableCell key={column.key} scope="col" align="right" aria-label={'name' in column ? column.name : undefined}>
            {column.label}
          </TableCell>
        ))}
      </TableRow>
    </TableHead>
    <TableBody>
      {stars.map(star => (
        <TableRow key={star}>
          <TableCell component="th" scope="row" sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{star}★</TableCell>
          <TableCell align="right">{totals.counts[star].toLocaleString()}</TableCell>
          {ratingColumns.map(column => (
            <TableCell key={column.key} align="right" sx={{ fontWeight: column.key === 'avg_ratings' ? 600 : 400 }}>
              {totals.counts[star] ? totals[column.key][star] : '—'}
            </TableCell>
          ))}
        </TableRow>
      ))}
    </TableBody>
  </RatingsTable>
);

export const TeamRatingsTable = ({
  teams,
  userTeam,
  onTeamClick,
}: {
  teams: RatingsStatsPageData['teams'];
  userTeam?: string;
  onTeamClick: (teamName: string) => void;
}) => {
  if (!teams.length) return <EmptyTable>No team ratings available.</EmptyTable>;

  return (
    <RatingsTable label="Team ratings leaderboard">
      <TableHead>
        <TableRow>
          <TableCell scope="col" align="right" sx={{ width: '1%' }}>Rank</TableCell>
          <TableCell scope="col">Team</TableCell>
          <TableCell scope="col" align="right" sx={{ width: '1%' }}>Rating</TableCell>
          <TableCell scope="col" align="right" sx={{ width: '1%' }}>Prestige</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {teams.map((team, index) => (
          <TableRow key={team.id} hover sx={{ bgcolor: team.name === userTeam ? 'action.selected' : undefined }}>
            <TableCell align="right" sx={{ color: 'text.secondary' }}>{index + 1}</TableCell>
            <TableCell component="th" scope="row">
              <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                <Box sx={{ width: 28, flexShrink: 0, display: 'grid', placeItems: 'center', '& img': { maxWidth: '100%' } }}>
                  <TeamLogo name={team.name} size={24} />
                </Box>
                <TeamLink name={team.name} onTeamClick={onTeamClick} />
              </Stack>
            </TableCell>
            <TableCell align="right" sx={{ fontWeight: 600 }}>{team.rating}</TableCell>
            <TableCell align="right">{team.prestige}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </RatingsTable>
  );
};
