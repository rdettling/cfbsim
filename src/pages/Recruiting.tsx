import { Alert, Box, Button, Paper, Snackbar, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { PageLayout } from '../components/layout/PageLayout';
import StageUnavailableState from '../components/layout/StageUnavailableState';
import { useDomainData } from '../domain/hooks';
import { loadRecruiting } from '../domain/league/loaders/loadRecruiting';
import type { RecruitingPageData } from '../types/pages';
import { ProspectMarket, type ProspectMarketSelection } from './recruiting/ProspectMarket';
import { RecruitingBoard } from './recruiting/RecruitingBoard';
import { RecruitingOverview } from './recruiting/RecruitingOverview';
import { RecruitingTutorialDialog } from './recruiting/RecruitingTutorialDialog';
import { normalizedAllocations, useRecruitingWorkspace } from './recruiting/useRecruitingWorkspace';

const Recruiting = () => {
  const [market, setMarket] = useState<ProspectMarketSelection | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const { data, loading, error, refresh } = useDomainData<RecruitingPageData>({ fetcher: loadRecruiting });
  const {
    boardProspects,
    committedProspects,
    draftAllocations,
    setDraftAllocations,
    draftPoints,
    allocationsValid,
    busy,
    notice,
    setNotice,
    changeBoard,
    advanceWeek,
    resolveSigningDay,
    clearPoints,
  } = useRecruitingWorkspace(data, refresh);

  const recruiting = data?.userRecruiting;
  const cursor = data?.cursor;
  const rules = data?.rules;
  const availablePoints = recruiting ? recruiting.pointBudget - draftPoints : 0;
  const updateBid = (id: number, points: number) =>
    setDraftAllocations(current => ({ ...current, [id]: points }));

  return (
    <PageLayout loading={loading} error={error} containerMaxWidth="xl" desktopViewportConstrained
      navbarData={data ? { ...data, advanceDisabled: busy || !allocationsValid } : undefined}
      offseasonAdvanceContext={{ recruitingAllocations: normalizedAllocations(draftAllocations) }}>
      {data && cursor && recruiting && rules && data.info.stage === 'recruiting' ? (
        <>
          <Stack spacing={1.5} useFlexGap sx={{ flex: { lg: 1 }, minHeight: 0 }}>
            <Paper component="section" aria-labelledby="recruiting-title" variant="outlined"
              sx={{ display: 'grid', alignItems: 'center', columnGap: 2, rowGap: 0.5, px: 2, py: 1,
                gridTemplateColumns: { xs: 'minmax(0, 1fr) auto', sm: 'auto minmax(0, 1fr) auto' },
                gridTemplateAreas: { xs: '"title help" "points points"', sm: '"title points help"' } }}>
              <Stack direction="row" spacing={1} useFlexGap
                sx={{ gridArea: 'title', alignItems: 'baseline', flexWrap: 'wrap', rowGap: 0 }}>
                <Typography id="recruiting-title" component="h1" variant="h6" sx={{ fontWeight: 700 }}>
                  My Board
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {cursor.status === 'active' ? `Week ${cursor.round} of 6` : 'Signing Day'}
                </Typography>
              </Stack>
              {cursor.status === 'active' && (
                <Typography role="group" aria-label="Weekly points" variant="body2" color="text.secondary"
                  sx={{ gridArea: 'points' }}>
                  <Box component="strong" sx={{ color: 'text.primary' }}>{draftPoints}</Box>
                  {' / '}{recruiting.pointBudget} pts assigned ·{' '}
                  <Box component="strong" sx={{ color: 'primary.main' }}>{Math.max(0, availablePoints)}</Box> for AI
                </Typography>
              )}
              <Button size="small" variant="outlined" onClick={() => setTutorialOpen(true)}
                sx={{ gridArea: 'help', justifySelf: 'end', whiteSpace: 'nowrap' }}>
                How to Recruit
              </Button>
            </Paper>
            {cursor.status === 'ready_for_signing_day' && (
              <Alert severity="info">
                Unsigned recruits choose the eligible team with the most interest. Resolve Signing Day to finish the class.
              </Alert>
            )}
            {!allocationsValid && (
              <Alert severity="error">Enter whole points within your weekly budget and each recruit’s cap.</Alert>
            )}

            <Box sx={{ display: 'grid', gridTemplateColumns: { lg: 'minmax(0, 1fr) 260px', xl: 'minmax(0, 1fr) 300px' },
              gridTemplateRows: { lg: 'minmax(0, 1fr)' }, gap: 1.5, flex: { lg: 1 }, minHeight: 0 }}>
              <RecruitingBoard
                targets={boardProspects}
                commitments={committedProspects}
                recruiting={recruiting}
                allocations={draftAllocations}
                availablePoints={availablePoints}
                meaningfulPursuitPoints={rules.meaningfulPursuitPoints}
                busy={busy}
                editable={cursor.status === 'active'}
                onSelect={prospect => setMarket({
                  prospectId: prospect.id,
                  availability: prospect.commitment ? 'class' : 'board',
                })}
                onAllocationChange={updateBid}
                onRemove={id => changeBoard(id, false)}
                onOpenMarket={() => setMarket({})}
                onClear={clearPoints}
                advanceLabel={cursor.status === 'ready_for_signing_day'
                  ? 'Resolve Signing Day' : cursor.round === 6 ? 'Complete Week 6' : 'Advance Week'}
                advanceDisabled={busy || !allocationsValid}
                onAdvance={cursor.status === 'ready_for_signing_day' ? resolveSigningDay : advanceWeek}
              />
              <RecruitingOverview recruiting={recruiting} onBrowsePosition={position => setMarket({ position })} />
            </Box>
          </Stack>

          {tutorialOpen && (
            <RecruitingTutorialDialog pointBudget={recruiting.pointBudget} perProspectCap={recruiting.perProspectCap}
              rules={rules} onClose={() => setTutorialOpen(false)} />
          )}
          {market && (
            <ProspectMarket
              prospects={data.prospects}
              positions={data.positions}
              recruiting={recruiting}
              userTeamName={data.team.name}
              week={cursor.round}
              allocations={draftAllocations}
              availablePoints={availablePoints}
              initial={market}
              editable={cursor.status === 'active'}
              busy={busy}
              onAllocationChange={updateBid}
              onChangeBoard={changeBoard}
              onClose={() => setMarket(null)}
            />
          )}
        </>
      ) : data && (
        <StageUnavailableState title="Recruiting unavailable"
          description="Interactive recruiting is available during the Recruiting stage."
          currentStage={data.info.stage} />
      )}
      <Snackbar open={Boolean(notice)} autoHideDuration={8000}
        onClose={() => setNotice(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        {notice ? (
          <Alert onClose={() => setNotice(null)} severity={notice.severity} variant="filled" role="status">
            {notice.message}
          </Alert>
        ) : undefined}
      </Snackbar>
    </PageLayout>
  );
};

export default Recruiting;
