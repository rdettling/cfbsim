import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CloseIcon from '@mui/icons-material/Close';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogContent,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import type { RecruitingPageData } from '../../types/pages';
import { StarRating } from '../../components/ui/StarRating';
import { ProspectDetails } from './ProspectDetails';

type Availability = 'unsigned' | 'board' | 'class' | 'committed' | 'all';
export type ProspectMarketSelection = { prospectId?: number; position?: string; availability?: Availability };

interface ProspectMarketProps {
  prospects: RecruitingPageData['prospects'];
  positions: string[];
  recruiting: NonNullable<RecruitingPageData['userRecruiting']>;
  userTeamName: string;
  week: number;
  allocations: Record<number, number>;
  availablePoints: number;
  initial: ProspectMarketSelection;
  editable: boolean;
  busy: boolean;
  onAllocationChange: (id: number, points: number) => void;
  onChangeBoard: (id: number, add: boolean) => void;
  onClose: () => void;
}

export const ProspectMarket = ({
  prospects, positions, recruiting, userTeamName, week, allocations, availablePoints,
  initial, editable, busy, onAllocationChange, onChangeBoard, onClose,
}: ProspectMarketProps) => {
  const theme = useTheme();
  const compact = useMediaQuery(theme.breakpoints.down('md'));
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const [query, setQuery] = useState('');
  const [position, setPosition] = useState(initial.position ?? 'all');
  const [stars, setStars] = useState('all');
  const [availability, setAvailability] = useState<Availability>(initial.availability ?? 'unsigned');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [selectedId, setSelectedId] = useState(initial.prospectId ?? null);
  const [showDetails, setShowDetails] = useState(Boolean(initial.prospectId));
  const headingRef = useRef<HTMLHeadingElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const lastSelectedButton = useRef<HTMLButtonElement | null>(null);

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase().replace(/^#/, '');
    return prospects.filter(prospect => {
      const signed = prospect.commitment;
      return (
        (!search || `${prospect.first} ${prospect.last}`.toLowerCase().includes(search) || String(prospect.nationalRank) === search) &&
        (position === 'all' || position === prospect.position) &&
        (stars === 'all' || stars === String(prospect.stars)) &&
        (availability === 'all' ||
          (availability === 'unsigned' && !signed) ||
          (availability === 'board' && prospect.onUserBoard) ||
          (availability === 'class' && signed?.teamId === recruiting.teamId) ||
          (availability === 'committed' && signed !== null))
      );
    });
  }, [availability, position, prospects, query, recruiting.teamId, stars]);

  const currentPage = Math.min(page, Math.max(0, Math.ceil(filtered.length / rowsPerPage) - 1));
  const visible = filtered.slice(currentPage * rowsPerPage, (currentPage + 1) * rowsPerPage);
  const prospect = (selectedId === null ? null : prospects.find(entry => entry.id === selectedId)) ?? visible[0];
  const detailMode = compact && showDetails && Boolean(prospect);

  useEffect(() => {
    if (detailMode) headingRef.current?.focus();
  }, [detailMode, prospect?.id]);

  const backToProspects = () => {
    setShowDetails(false);
    requestAnimationFrame(() => {
      if (lastSelectedButton.current?.isConnected) lastSelectedButton.current.focus();
      else searchRef.current?.focus();
    });
  };

  const resetSelection = () => {
    setPage(0);
    setSelectedId(null);
  };

  return (
    <Dialog open fullWidth maxWidth="xl" fullScreen={fullScreen} onClose={onClose}
      aria-labelledby="prospect-market-title" slotProps={{
        paper: { sx: { height: { sm: 'min(780px, 89dvh)' } } },
        transition: { onEntered: () => { if (detailMode) headingRef.current?.focus(); } },
      }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        gap: 1, px: 2, py: 1.25 }}>
        <Typography id="prospect-market-title" component="h2" variant="h6" sx={{ fontWeight: 700 }}>
          Prospect Market
        </Typography>
        <IconButton size="small" aria-label="Close Prospect Market" onClick={onClose}>
          <CloseIcon />
        </IconButton>
      </Box>
      <DialogContent dividers sx={{ p: 0, overflow: 'hidden', display: 'grid', minHeight: 0,
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.2fr) minmax(0, 1fr)' } }}>
        <Box component="section" aria-label="Browse prospects"
          sx={{ display: detailMode ? 'none' : 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0 }}>
          <Box sx={{ display: 'grid', gap: 1, px: 1.5, py: 1.25, borderBottom: 1, borderColor: 'divider',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
            <TextField id="market-search" size="small" label="Search name or rank" value={query} inputRef={searchRef}
              sx={{ gridColumn: '1 / -1' }} onChange={event => { setQuery(event.target.value); resetSelection(); }} />
            <TextField id="market-position" select size="small" label="Position" value={position}
              slotProps={{ select: { native: true } }}
              onChange={event => { setPosition(event.target.value); resetSelection(); }}>
              <option value="all">All</option>
              {positions.map(value => <option key={value} value={value}>{value.toUpperCase()}</option>)}
            </TextField>
            <TextField id="market-stars" select size="small" label="Stars" value={stars}
              slotProps={{ select: { native: true } }}
              onChange={event => { setStars(event.target.value); resetSelection(); }}>
              <option value="all">All</option>
              {[5, 4, 3, 2, 1].map(value => <option key={value} value={value}>{value} {value === 1 ? 'star' : 'stars'}</option>)}
            </TextField>
            <TextField id="market-status" select size="small" label="Status" value={availability}
              slotProps={{ select: { native: true } }}
              onChange={event => { setAvailability(event.target.value as Availability); resetSelection(); }}>
              <option value="all">All</option>
              <option value="unsigned">Unsigned</option>
              <option value="board">My board</option>
              <option value="class">My class</option>
              <option value="committed">Committed</option>
            </TextField>
          </Box>
          <TableContainer key={currentPage} sx={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
            {visible.length ? (
              <Table size="small" stickyHeader aria-label="Recruiting prospect market"
                sx={{ tableLayout: 'fixed', '& th': { bgcolor: 'background.default', color: 'text.secondary' },
                  '& .MuiTableCell-root': { px: 1.5 } }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Prospect</TableCell>
                    <TableCell align="right" sx={{ width: 60 }}>Fit</TableCell>
                    <TableCell align="right" sx={{ width: { xs: 82, sm: 100 } }}>Board</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {visible.map(entry => {
                    const name = `${entry.first} ${entry.last}`;
                    return (
                      <TableRow key={entry.id} hover selected={!compact && prospect?.id === entry.id}>
                        <TableCell>
                          <Button size="small" aria-label={`View details for ${name}`}
                            aria-controls="market-prospect-details"
                            aria-current={prospect?.id === entry.id ? true : undefined}
                            onClick={event => {
                              lastSelectedButton.current = event.currentTarget;
                              setSelectedId(entry.id);
                              setShowDetails(true);
                            }}
                            sx={{ textAlign: 'left', p: 0, minWidth: 0, textTransform: 'none', fontWeight: 700 }}>
                            {name}
                          </Button>
                          <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center', rowGap: 0 }}>
                            <Typography variant="caption" color="text.secondary">
                              #{entry.nationalRank} · {entry.position.toUpperCase()} · {entry.state}
                            </Typography>
                            <StarRating value={entry.stars} size={11} />
                          </Stack>
                        </TableCell>
                        <TableCell align="right">{Math.round(entry.userFit)}</TableCell>
                        <TableCell align="right">
                          {entry.onUserBoard || entry.commitment ? (
                            <Typography variant="caption" color="text.secondary">
                              {entry.onUserBoard ? 'On board' : 'Committed'}
                            </Typography>
                          ) : (
                            <Button size="small" disabled={busy || !editable || !entry.canAdd}
                              onClick={event => {
                                event.currentTarget.closest('tr')?.querySelector('button')?.focus();
                                onChangeBoard(entry.id, true);
                              }}
                              aria-label={`Add ${name} to board`}>
                              Add
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            ) : (
              <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>
                No prospects match these filters.
              </Typography>
            )}
          </TableContainer>
          <TablePagination component="div" labelRowsPerPage="Rows" count={filtered.length} page={currentPage}
            rowsPerPage={rowsPerPage} rowsPerPageOptions={[25, 50, 100]}
            onPageChange={(_, next) => { setPage(next); setSelectedId(null); }}
            onRowsPerPageChange={event => { setRowsPerPage(Number(event.target.value)); resetSelection(); }}
            sx={{ borderTop: 1, borderColor: 'divider', '& .MuiToolbar-root': { minHeight: 44, pl: 1.5 },
              '& .MuiTablePagination-select': { mr: { xs: 1, sm: 2 } },
              '& .MuiTablePagination-actions': { ml: { xs: 0.5, sm: 2 } } }} />
        </Box>
        <Stack id="market-prospect-details" component="section" aria-label="Prospect details"
          sx={{ display: { xs: detailMode ? 'flex' : 'none', md: 'flex' }, minHeight: 0, minWidth: 0,
            borderLeft: { md: 1 }, borderColor: 'divider' }}>
          {compact && (
            <Box sx={{ borderBottom: 1, borderColor: 'divider', px: 1.25, py: 0.5 }}>
              <Button size="small" startIcon={<ArrowBackIcon />} onClick={backToProspects}>
                Back to prospects
              </Button>
            </Box>
          )}
          {prospect ? (
            <ProspectDetails key={prospect.id} prospect={prospect} recruiting={recruiting} userTeamName={userTeamName}
              week={week} allocations={allocations} availablePoints={availablePoints} editable={editable} busy={busy}
              headingRef={headingRef} onAllocationChange={onAllocationChange} onChangeBoard={onChangeBoard} />
          ) : (
            <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>
              Select a prospect to see their recruiting details.
            </Typography>
          )}
        </Stack>
      </DialogContent>
    </Dialog>
  );
};
