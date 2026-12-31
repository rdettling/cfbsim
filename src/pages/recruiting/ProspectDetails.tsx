import type { Ref } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import type { RecruitingPageData } from '../../types/pages';
import { StarRating } from '../../components/ui/StarRating';
import { ProspectInterestRace } from './ProspectInterestRace';
import { RecruitingBidControls } from './RecruitingBidControls';

type Prospect = RecruitingPageData['prospects'][number];
type Recruiting = NonNullable<RecruitingPageData['userRecruiting']>;

export const ProspectDetails = ({
  prospect,
  recruiting,
  userTeamName,
  week,
  allocations,
  availablePoints,
  editable,
  busy,
  headingRef,
  onAllocationChange,
  onChangeBoard,
}: {
  prospect: Prospect;
  recruiting: Recruiting;
  userTeamName: string;
  week: number;
  allocations: Record<number, number>;
  availablePoints: number;
  editable: boolean;
  busy: boolean;
  headingRef: Ref<HTMLHeadingElement>;
  onAllocationChange: (id: number, points: number) => void;
  onChangeBoard: (id: number, add: boolean) => void;
}) => {
  const name = `${prospect.first} ${prospect.last}`;
  const leader = prospect.standings.find(standing => standing.leader);
  const boardUnavailable = !editable || busy || (!prospect.onUserBoard && !prospect.canAdd);
  const showForecast = editable && !prospect.commitment;
  const preferences = [
    ['Prestige', prospect.preferenceWeights.prestige],
    ['Proximity', prospect.preferenceWeights.proximity],
    ['Playing time', prospect.preferenceWeights.playingTime],
    ['Recent success', prospect.preferenceWeights.recentSuccess],
  ] as const;
  const commitmentNeeds = [
    prospect.commitmentThresholdRemaining > 0 && `${prospect.commitmentThresholdRemaining.toFixed(1)} more interest`,
    prospect.commitmentLeadRemaining > 0 && `${prospect.commitmentLeadRemaining.toFixed(1)} more lead`,
  ].filter(Boolean).join(' and ');

  let raceLabel = 'Open recruitment';
  if (prospect.commitment) raceLabel = `Committed to ${prospect.commitment.teamName}`;
  else if (leader) raceLabel = `${leader.teamName} leads`;

  const decisionLabel = week < prospect.firstDecisionWeek
    ? `Earliest decision Week ${prospect.firstDecisionWeek}`
    : commitmentNeeds
      ? `${commitmentNeeds} to commit early`
      : 'Leading offer meets commitment thresholds';

  return (
    <Box sx={{ overflowY: 'auto', minHeight: 0, flex: 1 }}>
      <Stack spacing={0.75} sx={{ px: 1.5, py: 1.25, borderBottom: 1, borderColor: 'divider',
        position: 'sticky', top: 0, zIndex: 2, bgcolor: 'background.paper' }}>
        <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <Box>
            <Typography component="h3" variant="h6" sx={{ fontWeight: 700, lineHeight: 1.25 }} tabIndex={-1} ref={headingRef}>
              {name}
            </Typography>
            <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
              <Typography color="text.secondary" variant="caption">
                #{prospect.nationalRank} · {prospect.position.toUpperCase()} · {prospect.state}
              </Typography>
              <StarRating value={prospect.stars} size={13} />
            </Stack>
          </Box>
          {!prospect.commitment && (
            <Button size="small" variant={prospect.onUserBoard ? 'outlined' : 'contained'}
              onClick={() => onChangeBoard(prospect.id, !prospect.onUserBoard)}
              disabled={boardUnavailable}>
              {prospect.onUserBoard ? 'Remove from Board' : 'Add to Board'}
            </Button>
          )}
        </Stack>
        <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'baseline', flexWrap: 'wrap', rowGap: 0.25 }}>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>{raceLabel}</Typography>
          <Typography variant="caption" color="text.secondary">
            Fit {Math.round(prospect.userFit)}{showForecast && ` · ${decisionLabel}`}
          </Typography>
        </Stack>
        {showForecast && !prospect.onUserBoard && !prospect.canAdd && (
          <Typography variant="caption" color="text.secondary">
            {prospect.canAcceptCommitment
              ? `Your board is full (${recruiting.boardLimit} prospects).`
              : 'Your class has no room at this position.'}
          </Typography>
        )}
        {showForecast && prospect.onUserBoard && (
          <Stack direction="row" spacing={0.75} useFlexGap sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'baseline', flexWrap: 'wrap' }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>This week’s bid</Typography>
              <Typography variant="caption" color="text.secondary">{Math.max(0, availablePoints)} pts left</Typography>
            </Stack>
            <RecruitingBidControls name={name} points={allocations[prospect.id] ?? 0} availablePoints={availablePoints}
              perProspectCap={recruiting.perProspectCap} disabled={busy} onChange={points => onAllocationChange(prospect.id, points)} />
          </Stack>
        )}
      </Stack>

      <Stack spacing={0.75} sx={{ px: 1.5, py: 1.25 }}>
        <ProspectInterestRace prospect={prospect} userTeamId={recruiting.teamId} userTeamName={userTeamName}
          allocations={allocations} showForecast={showForecast} />
        <Box component="section" aria-label="Prospect preferences" sx={{ borderTop: 1, borderColor: 'divider', pt: 0.75 }}>
          <Typography component="h4" variant="subtitle2" sx={{ mb: 0.5 }}>Preferences</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: 2, rowGap: 0.25 }}>
            {preferences.map(([label, value]) => (
              <Stack key={label} direction="row" spacing={0.5} useFlexGap sx={{ justifyContent: 'space-between' }}>
                <Typography variant="caption" color="text.secondary">{label}</Typography>
                <Typography variant="caption" sx={{ fontWeight: 700 }}>{value}%</Typography>
              </Stack>
            ))}
          </Box>
        </Box>
      </Stack>
    </Box>
  );
};
