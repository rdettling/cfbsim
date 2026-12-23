import {
  Box,
  LinearProgress,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import type { Team } from '../../../types/domain';

type OddsSide = {
  spread: string;
  moneyline: string;
  winProb?: number;
};

type GameContextPanelProps = {
  awayTeam: Team;
  homeTeam: Team;
  awaySide: OddsSide;
  homeSide: OddsSide;
  completed: boolean;
};

export const GameContextPanel = ({
  awayTeam,
  homeTeam,
  awaySide,
  homeSide,
  completed,
}: GameContextPanelProps) => {
  const hasProbabilities = awaySide.winProb !== undefined && homeSide.winProb !== undefined;

  return (
    <Paper component="section" variant="outlined" aria-label="Game context" sx={{ p: 1 }}>
      <Typography component="h2" variant="subtitle2" sx={{ fontWeight: 700, mb: 0.25 }}>
        {completed ? 'Pregame odds' : 'Matchup odds'}
      </Typography>

      <Table
        size="small"
        sx={{
          tableLayout: 'fixed',
          '& .MuiTableCell-root': { px: 0.5, py: 0.25, lineHeight: 1.4 },
          '& .MuiTableCell-root:first-of-type': { pl: 0 },
          '& .MuiTableCell-root:last-of-type': { pr: 0 },
          '& .MuiTableCell-head': { color: 'text.secondary', typography: 'caption' },
          '& .MuiTableBody-root .MuiTableRow-root:last-of-type > *': { borderBottom: 0 },
        }}
      >
        <TableHead>
          <TableRow>
            <TableCell scope="col">Team</TableCell>
            <TableCell scope="col" align="right" sx={{ width: hasProbabilities ? '19%' : '27%' }}>
              Spread
            </TableCell>
            <TableCell scope="col" align="right" sx={{ width: hasProbabilities ? '25%' : '32%' }}>
              Moneyline
            </TableCell>
            {hasProbabilities && (
              <TableCell scope="col" align="right" aria-label="Win probability" sx={{ width: '31%' }}>
                Win %
              </TableCell>
            )}
          </TableRow>
        </TableHead>
        <TableBody>
          {[
            { team: awayTeam, side: awaySide },
            { team: homeTeam, side: homeSide },
          ].map(({ team, side }) => (
            <TableRow key={team.id}>
              <TableCell component="th" scope="row">
                <Typography variant="body2" noWrap title={team.name} sx={{ fontWeight: 700, lineHeight: 'inherit' }}>
                  {team.abbreviation || team.name}
                </Typography>
              </TableCell>
              <TableCell align="right">{side.spread || '—'}</TableCell>
              <TableCell align="right">{side.moneyline || '—'}</TableCell>
              {hasProbabilities && (
                <TableCell align="right">
                  {side.winProb !== undefined && (
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 0.75 }}>
                      <LinearProgress
                        aria-hidden="true"
                        variant="determinate"
                        value={side.winProb * 100}
                        sx={{ flex: '0 1 36px', height: 4, borderRadius: 1, bgcolor: 'action.hover' }}
                      />
                      <Box component="span" sx={{ minWidth: '4ch', fontWeight: 700 }}>
                        {Math.round(side.winProb * 100)}%
                      </Box>
                    </Box>
                  )}
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Paper>
  );
};
