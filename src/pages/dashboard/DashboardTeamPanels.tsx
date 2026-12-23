import {
  Box,
  Chip,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import type { ReactNode } from 'react';
import { TeamLink } from '../../components/team/TeamLink';
import { TeamLogo } from '../../components/team/TeamLogo';
import { DashboardPanel } from './DashboardPanel';
import type { DashboardTeam, DashboardTeamClickHandler } from './types';

type DashboardTeamListProps = {
  teams: DashboardTeam[];
  currentTeamName: string;
  teamColor: string;
  onTeamClick: DashboardTeamClickHandler;
};

const DashboardTeamTable = ({ children }: { children: ReactNode }) => (
  <Table
    size="small"
    stickyHeader
    sx={{
      tableLayout: 'fixed',
      '& .MuiTableCell-root': { px: 0.75, py: 0.875 },
      '& .MuiTableCell-head': {
        color: 'text.secondary',
        fontSize: '0.75rem',
        whiteSpace: 'nowrap',
      },
      '& .MuiTableCell-root:first-child': { pl: 1.25 },
      '& .MuiTableCell-root:last-child': { pr: 1.25 },
      '& tbody tr:last-of-type > *': { borderBottom: 0 },
    }}
  >
    {children}
  </Table>
);

const DashboardTeamIdentity = ({
  name,
  isCurrentTeam,
  onTeamClick,
}: {
  name: string;
  isCurrentTeam: boolean;
  onTeamClick: DashboardTeamClickHandler;
}) => (
  <TableCell component="th" scope="row">
    <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
      <Box
        sx={{
          width: 24,
          flexShrink: 0,
          display: 'grid',
          placeItems: 'center',
          '& img': { maxWidth: '100%', objectFit: 'contain' },
        }}
      >
        <TeamLogo name={name} size={24} />
      </Box>
      <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
        <TeamLink name={name} onTeamClick={onTeamClick} />
        {isCurrentTeam && (
          <Chip label="You" variant="outlined" size="small" sx={{ ml: 0.5, height: 18 }} />
        )}
      </Box>
    </Stack>
  </TableCell>
);

const DashboardTeamRow = ({
  isCurrentTeam,
  teamColor,
  children,
}: {
  isCurrentTeam: boolean;
  teamColor: string;
  children: ReactNode;
}) => (
  <TableRow
    selected={isCurrentTeam}
    sx={isCurrentTeam ? {
      '& > :first-child': {
        boxShadow: theme => `inset 3px 0 ${teamColor || theme.palette.primary.main}`,
      },
    } : undefined}
  >
    {children}
  </TableRow>
);

export const DashboardStandingsPanel = ({
  conferenceName,
  teams,
  currentTeamName,
  teamColor,
  onTeamClick,
}: DashboardTeamListProps & { conferenceName: string }) => (
  <DashboardPanel
    title={conferenceName === 'Independent' ? 'Independent Teams' : `${conferenceName} Standings`}
    ariaLabel={
      conferenceName === 'Independent' ? 'Independent teams' : `${conferenceName} standings`
    }
  >
    {teams.length > 0 ? (
      <DashboardTeamTable>
        <TableHead>
          <TableRow>
            <TableCell>Team</TableCell>
            <TableCell align="center" sx={{ width: 46 }}>Rating</TableCell>
            <TableCell align="center" sx={{ width: 44 }} aria-label="Conference record">
              Conf.
            </TableCell>
            <TableCell align="center" sx={{ width: 54 }}>Overall</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {teams.map(team => {
            const isCurrentTeam = team.name === currentTeamName;
            return (
              <DashboardTeamRow key={team.name} isCurrentTeam={isCurrentTeam} teamColor={teamColor}>
                <DashboardTeamIdentity
                  name={team.name}
                  isCurrentTeam={isCurrentTeam}
                  onTeamClick={onTeamClick}
                />
                <TableCell align="center">{team.rating}</TableCell>
                <TableCell align="center">{team.confWins}-{team.confLosses}</TableCell>
                <TableCell align="center">{team.totalWins}-{team.totalLosses}</TableCell>
              </DashboardTeamRow>
            );
          })}
        </TableBody>
      </DashboardTeamTable>
    ) : (
      <PanelEmptyState message="No conference standings are available." />
    )}
  </DashboardPanel>
);

export const DashboardRankingsPanel = ({
  teams,
  currentTeamName,
  teamColor,
  onTeamClick,
}: DashboardTeamListProps) => (
  <DashboardPanel title="AP Top 10" ariaLabel="AP Top 10 rankings">
    {teams.length > 0 ? (
      <DashboardTeamTable>
        <TableHead>
          <TableRow>
            <TableCell align="center" sx={{ width: 46 }}>Rank</TableCell>
            <TableCell>Team</TableCell>
            <TableCell align="center" sx={{ width: 56 }}>Record</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {teams.map((team, index) => {
            const isCurrentTeam = team.name === currentTeamName;
            return (
              <DashboardTeamRow key={team.name} isCurrentTeam={isCurrentTeam} teamColor={teamColor}>
                <TableCell align="center">{index + 1}</TableCell>
                <DashboardTeamIdentity
                  name={team.name}
                  isCurrentTeam={isCurrentTeam}
                  onTeamClick={onTeamClick}
                />
                <TableCell align="center">{team.totalWins}-{team.totalLosses}</TableCell>
              </DashboardTeamRow>
            );
          })}
        </TableBody>
      </DashboardTeamTable>
    ) : (
      <PanelEmptyState message="No national rankings are available." />
    )}
  </DashboardPanel>
);

const PanelEmptyState = ({ message }: { message: string }) => (
  <Box sx={{ p: 2 }}>
    <Typography variant="body2" color="text.secondary">
      {message}
    </Typography>
  </Box>
);
