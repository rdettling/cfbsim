import { Link as RouterLink } from 'react-router-dom';
import {
  Button,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { DataTable } from '../../components/ui/DataTable';
import {
  formatOvertime,
  type SuperlativesViewProps,
  formatFinalScore,
} from './presentation';
import { SuperlativeTeamIdentity } from './SuperlativeTeamIdentity';

export const SuperlativesDesktopTable = ({
  label,
  metricLabel,
  rows,
  onTeamClick,
}: SuperlativesViewProps) => (
  <DataTable ariaLabel={label} minWidth={720}>
    <TableHead>
      <TableRow>
        <TableCell sx={{ width: 76 }}>Week</TableCell>
        <TableCell sx={{ minWidth: 150 }}>Winner</TableCell>
        <TableCell align="center" sx={{ width: 96 }}>Final</TableCell>
        <TableCell sx={{ minWidth: 150 }}>Loser</TableCell>
        <TableCell align="right" sx={{ minWidth: 150 }}>{metricLabel}</TableCell>
        <TableCell sx={{ minWidth: 105 }}>Context</TableCell>
        <TableCell align="right" sx={{ width: 100 }}>Game</TableCell>
      </TableRow>
    </TableHead>
    <TableBody>
      {rows.map(({ game, metric }) => {
        const overtime = formatOvertime(game.overtime);
        return (
          <TableRow key={game.gameId} hover>
            <TableCell sx={{ fontWeight: 700 }}>{game.week}</TableCell>
            <TableCell>
              <SuperlativeTeamIdentity team={game.winner} onTeamClick={onTeamClick} />
            </TableCell>
            <TableCell align="center">
              <Typography sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                {formatFinalScore(game)}
              </Typography>
              {overtime && (
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  {overtime}
                </Typography>
              )}
            </TableCell>
            <TableCell>
              <SuperlativeTeamIdentity team={game.loser} onTeamClick={onTeamClick} />
            </TableCell>
            <TableCell align="right">{metric}</TableCell>
            <TableCell>{game.label}</TableCell>
            <TableCell align="right">
              <Button component={RouterLink} to={`/game/${game.gameId}`} size="small">
                Summary
              </Button>
            </TableCell>
          </TableRow>
        );
      })}
    </TableBody>
  </DataTable>
);
