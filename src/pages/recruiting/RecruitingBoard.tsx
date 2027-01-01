import {
  Button,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import type { RecruitingPageData } from '../../types/pages';
import { RecruitingBoardRow } from './RecruitingBoardRow';

type Prospect = RecruitingPageData['prospects'][number];
type Recruiting = NonNullable<RecruitingPageData['userRecruiting']>;

interface RecruitingBoardProps {
  targets: Prospect[];
  recruiting: Recruiting;
  allocations: Record<number, number>;
  availablePoints: number;
  meaningfulPursuitPoints: number;
  busy: boolean;
  editable: boolean;
  onSelect: (prospect: Prospect) => void;
  onAllocationChange: (prospectId: number, points: number) => void;
  onRemove: (prospectId: number) => void;
  onOpenMarket: () => void;
  onClear: () => void;
  advanceLabel: string;
  advanceDisabled: boolean;
  onAdvance: () => void;
}

export const RecruitingBoard = ({
  targets,
  recruiting,
  allocations,
  availablePoints,
  meaningfulPursuitPoints,
  busy,
  editable,
  onSelect,
  onAllocationChange,
  onRemove,
  onOpenMarket,
  onClear,
  advanceLabel,
  advanceDisabled,
  onAdvance,
}: RecruitingBoardProps) => {
  return (
    <Paper component="section" aria-label="Recruiting board" variant="outlined"
      sx={{ display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0, overflow: 'hidden' }}>
      <Stack direction="row" spacing={0.75} useFlexGap
        sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', px: 1,
          borderBottom: 1, borderColor: 'divider' }}>
        <Typography variant="body2" sx={{ px: 0.5, fontWeight: 600 }}>
          Targets ({targets.length}/{recruiting.boardLimit})
        </Typography>
        <Button variant="outlined" size="small" onClick={onOpenMarket} disabled={busy} sx={{ mx: 0.5, my: 0.75 }}>
          Prospect Market
        </Button>
      </Stack>

      <TableContainer
        sx={{ flex: 1, minHeight: 0, maxHeight: { xs: '36dvh', sm: '50dvh', lg: 'none' }, overflow: 'auto' }}>
        {targets.length > 0 ? (
          <Table size="small" stickyHeader aria-label="Recruiting targets"
            sx={{ tableLayout: 'fixed', '& th': { color: 'text.secondary', bgcolor: 'background.default' },
              '& .MuiTableCell-root': { px: { xs: 1.25, sm: 2 } } }}>
            <TableHead>
              <TableRow>
                <TableCell>Prospect</TableCell>
                <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' }, width: 80 }}>Fit</TableCell>
                <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' }, width: { sm: '30%', lg: '28%' } }}>
                  Race
                </TableCell>
                {editable && <TableCell align="right" sx={{ width: { xs: 156, sm: 180 } }}>This week’s bid</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {targets.map(prospect => (
                <RecruitingBoardRow key={prospect.id} prospect={prospect}
                  points={allocations[prospect.id] ?? 0}
                  availablePoints={availablePoints}
                  perProspectCap={recruiting.perProspectCap}
                  userTeamId={recruiting.teamId}
                  meaningfulPursuitPoints={meaningfulPursuitPoints}
                  editable={editable}
                  busy={busy}
                  onSelect={() => onSelect(prospect)}
                  onAllocationChange={value => onAllocationChange(prospect.id, value)}
                  onRemove={() => onRemove(prospect.id)}
                />
              ))}
            </TableBody>
          </Table>
        ) : (
          <Stack sx={{ alignItems: 'flex-start', p: { xs: 2, sm: 3 }, gap: 0.5 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Your board is empty
            </Typography>
            {editable && (
              <Typography variant="body2" color="text.secondary">
                Add targets from the Prospect Market, or advance a week to let the AI build your board.
              </Typography>
            )}
          </Stack>
        )}
      </TableContainer>

      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', justifyContent: 'space-between',
        borderTop: 1, borderColor: 'divider', px: { xs: 1.25, sm: 2 }, py: 1.25 }}>
        <Typography variant="caption" color="text.secondary">
          {editable && `${recruiting.perProspectCap} pts max per recruit`}
        </Typography>
        <Stack direction="row" spacing={{ xs: 0.5, sm: 1 }} useFlexGap sx={{ flexShrink: 0, alignItems: 'center' }}>
          {editable && (
            <Button size="small" onClick={onClear} disabled={busy || !Object.values(allocations).some(Boolean)}>
              Clear Points
            </Button>
          )}
          <Button variant="contained" onClick={onAdvance} disabled={advanceDisabled}>
            {advanceLabel}
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
};
