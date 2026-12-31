import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { Box, ButtonBase, Divider, LinearProgress, Paper, Stack, Typography } from '@mui/material';
import type { RecruitingPageData } from '../../types/pages';

type Recruiting = NonNullable<RecruitingPageData['userRecruiting']>;

export const RecruitingOverview = ({
  recruiting,
  onBrowsePosition,
}: {
  recruiting: Recruiting;
  onBrowsePosition: (position: string) => void;
}) => {
  const signed = recruiting.commitmentIds.length;
  const needs = recruiting.positions
    .filter(position => position.softDeficit > 0 || position.starterShortage > 0)
    .sort((left, right) => right.starterShortage - left.starterShortage || right.softDeficit - left.softDeficit);

  return (
    <Paper component="aside" aria-label="Signing class and roster needs" variant="outlined"
      sx={{ minHeight: 0, minWidth: 0, overflowY: { lg: 'auto' } }}>
      <Box sx={{ p: 2 }}>
        <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 700 }}>Signing class</Typography>
        <Stack direction="row" spacing={0.75} sx={{ alignItems: 'baseline', mt: 0.5 }}>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>{signed}</Typography>
          <Typography variant="body2" color="text.secondary">committed</Typography>
        </Stack>
        <LinearProgress variant="determinate"
          value={recruiting.maximumSigningCapacity ? signed / recruiting.maximumSigningCapacity * 100 : 0}
          aria-label="Signing capacity used" sx={{ mt: 0.75, mb: 1, borderRadius: 1 }} />
        <Typography color="text.secondary" variant="body2">
          {recruiting.remainingBaseSlots} base slots left · {recruiting.remainingMaximumSlots} total with oversigning
        </Typography>
      </Box>
      <Divider />
      <Box sx={{ p: 2 }}>
        <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>
          Roster needs
        </Typography>
        {needs.length === 0 ? (
          <Typography variant="body2" color="text.secondary">All roster targets are covered.</Typography>
        ) : (
          <Stack divider={<Divider />} sx={{ display: { sm: 'grid', lg: 'flex' }, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: 2,
            '& hr': { display: { sm: 'none', lg: 'block' } } }}>
            {needs.map(need => (
              <ButtonBase key={need.position} onClick={() => onBrowsePosition(need.position)}
                aria-label={`Browse ${need.position.toUpperCase()} prospects`}
                sx={{ display: 'flex', width: '100%', justifyContent: 'space-between', borderRadius: 1,
                  minHeight: 35, px: 0.5, gap: 0.75, textAlign: 'left',
                  '&:hover, &.Mui-focusVisible': { bgcolor: 'action.hover' } }}>
                <Typography variant="body2" color="primary.main" sx={{ fontWeight: 700 }}>
                  {need.position.toUpperCase()}
                </Typography>
                <Stack direction="row" spacing={0.25} sx={{ alignItems: 'center' }}>
                  <Typography variant="caption" color={need.starterShortage ? 'warning.dark' : 'text.secondary'}>
                    {need.starterShortage ? `${need.starterShortage} starter ${need.starterShortage === 1 ? 'opening' : 'openings'}`
                      : `${need.projected} of ${need.softTarget} filled`}
                  </Typography>
                  <ChevronRightIcon fontSize="small" sx={{ color: 'text.disabled' }} />
                </Stack>
              </ButtonBase>
            ))}
          </Stack>
        )}
      </Box>
    </Paper>
  );
};
