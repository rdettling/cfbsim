import CloseIcon from '@mui/icons-material/Close';
import { Box, Button, IconButton, Stack, TableCell, TableRow, Typography } from '@mui/material';
import { StarRating } from '../../components/ui/StarRating';
import type { RecruitingPageData } from '../../types/pages';
import { RecruitingBidControls } from './RecruitingBidControls';

type Prospect = RecruitingPageData['prospects'][number];

const prospectStatus = (prospect: Prospect, teamId: number, meaningfulPursuitPoints: number) => {
  if (prospect.commitment) {
    const week = prospect.commitment.round;
    return {
      label: week === 'signing_day' ? 'Signing Day' : `Week ${week}`,
      color: 'success.dark',
    };
  }
  if (!prospect.canAcceptCommitment) return { label: 'No room at position', color: 'warning.dark' };

  const own = prospect.standings.find(standing => standing.teamId === teamId);
  if (prospect.leaderTeamId === teamId) {
    const contested = prospect.standings.some(standing => standing.teamId !== teamId && standing.eligible);
    return {
      label: contested ? `${prospect.leadMargin.toFixed(1)} ahead` : 'Leading unopposed',
      color: 'success.dark',
    };
  }
  if (prospect.leaderTeamId !== null) {
    const gap = prospect.leaderInterest - (own?.totalInterest ?? prospect.userFit * 0.4);
    if (gap > 0) return { label: `${gap.toFixed(1)} behind`, color: 'warning.dark' };
  }
  const needed = meaningfulPursuitPoints - (own?.lifetimePoints ?? 0);
  return {
    label: needed > 0 ? `${needed} pts to qualify` : 'In contention',
    color: 'text.secondary',
  };
};

export const RecruitingBoardRow = ({
  prospect,
  points,
  availablePoints,
  perProspectCap,
  userTeamId,
  meaningfulPursuitPoints,
  showingTargets,
  editable,
  busy,
  onSelect,
  onAllocationChange,
  onRemove,
}: {
  prospect: Prospect;
  points: number;
  availablePoints: number;
  perProspectCap: number;
  userTeamId: number;
  meaningfulPursuitPoints: number;
  showingTargets: boolean;
  editable: boolean;
  busy: boolean;
  onSelect: () => void;
  onAllocationChange: (points: number) => void;
  onRemove: () => void;
}) => {
  const name = `${prospect.first} ${prospect.last}`;
  const status = prospectStatus(prospect, userTeamId, meaningfulPursuitPoints);
  const editableBid = editable && !busy;

  return (
    <TableRow hover>
      <TableCell>
        <Button size="small" onClick={onSelect} aria-label={`View details for ${name}`}
          sx={{ display: 'inline', p: 0, minWidth: 0, textAlign: 'left', textTransform: 'none', fontWeight: 700 }}>
          {name}
        </Button>
        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center', rowGap: 0 }}>
          <Typography variant="caption" color="text.secondary">
            #{prospect.nationalRank} · {prospect.position.toUpperCase()}
            <Box component="span" sx={{ display: { sm: 'none' } }}> · Fit {Math.round(prospect.userFit)}</Box>
          </Typography>
          <StarRating value={prospect.stars} size={11} />
        </Stack>
        <Typography variant="caption" sx={{ display: { xs: 'block', sm: 'none' }, color: status.color }}>
          {status.label}
        </Typography>
      </TableCell>
      <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' }, fontVariantNumeric: 'tabular-nums' }}>
        {Math.round(prospect.userFit)}
      </TableCell>
      <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
        <Typography variant="body2" color={status.color}>{status.label}</Typography>
        {showingTargets && prospect.leaderTeamId !== null && prospect.leaderTeamId !== userTeamId && (
          <Typography component="div" variant="caption" color="text.secondary">
            {prospect.standings.find(standing => standing.leader)?.teamName} leads
          </Typography>
        )}
      </TableCell>
      {showingTargets && (
        <TableCell align="right">
          <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'flex-end', gap: { xs: 0.2, sm: 0.5 } }}>
            <RecruitingBidControls name={name} points={points} availablePoints={availablePoints}
              perProspectCap={perProspectCap} disabled={!editableBid} onChange={onAllocationChange} />
            <IconButton size="small" onClick={onRemove} disabled={!editableBid}
              aria-label={`Remove ${name} from board`}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Stack>
        </TableCell>
      )}
    </TableRow>
  );
};
