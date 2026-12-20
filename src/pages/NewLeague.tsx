import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  Drawer,
  Paper,
  Tab,
  Tabs,
  Typography,
} from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { PublicPageLayout } from '../components/layout/PublicPageLayout';
import { ROUTES } from '../constants/routes';
import {
  buildPreviewConferencePlan,
  resolvePreviewConferencePlan,
  validateNewLeagueConferencePlan,
} from '../domain/conferencePlan';
import { loadHomeData } from '../domain/league/loaders/season/loadHomeData';
import { loadNewLeagueData } from '../domain/league/loaders/season/loadNewLeagueData';
import { startNewLeague } from '../domain/league/commands/startNewLeague';
import type {
  ConferenceChange,
  CustomConferencePlan,
  PlayoffTeamCount,
} from '../types/domain';
import type { NewLeagueData, StartNewLeagueInput } from '../types/league';
import { AlignmentSection } from './new-league/AlignmentSection';
import { ConferenceGamesSection, conferenceGameFieldId } from './new-league/ConferenceGamesSection';
import { NewLeagueSummary } from './new-league/NewLeagueSummary';
import { NewLeagueActions } from './new-league/NewLeagueActions';
import { PostseasonSection } from './new-league/PostseasonSection';
import { ProgramSection } from './new-league/ProgramSection';
import {
  CREATION_SECTIONS,
  RULES_TABS,
  canAccessCreationSection,
  type AlignmentMode,
  type CreationProgress,
  type CreationSection,
  type RulesTab,
} from './new-league/types';

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

const buildInput = (
  year: string,
  teamName: string,
  alignmentMode: AlignmentMode,
  plan: CustomConferencePlan,
  playoffTeams: PlayoffTeamCount,
  playoffAutobids: number,
  conferenceChampionsReceiveTopSeeds: boolean,
): StartNewLeagueInput => ({
  year,
  teamName,
  conferenceSetup:
    alignmentMode === 'custom'
      ? { mode: 'custom', plan }
      : { mode: 'historical' },
  playoff: {
    teams: playoffTeams,
    autobids: playoffTeams === 12 ? playoffAutobids : undefined,
    conferenceChampionsReceiveTopSeeds:
      playoffTeams === 12 ? conferenceChampionsReceiveTopSeeds : false,
  },
});

const NewLeague = () => {
  const navigate = useNavigate();
  const previewRequestId = useRef(0);
  const reviewFocusId = useRef<string | null>(null);
  const [data, setData] = useState<NewLeagueData | null>(null);
  const [hasSavedLeague, setHasSavedLeague] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [pendingYear, setPendingYear] = useState<string | null>(null);
  const [yearError, setYearError] = useState<string | null>(null);
  const [section, setSection] = useState<CreationSection>('program');
  const [rulesTab, setRulesTab] = useState<RulesTab>('alignment');
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedTeam, setSelectedTeam] = useState<string | null>(null);
  const [teamSearch, setTeamSearch] = useState('');
  const [alignmentMode, setAlignmentMode] = useState<AlignmentMode>('historical');
  const [conferencePlan, setConferencePlan] = useState<CustomConferencePlan>({
    assignments: {},
    conferenceGames: {},
  });
  const [planHistory, setPlanHistory] = useState<CustomConferencePlan[]>([]);
  const [conferenceScheduleIssues, setConferenceScheduleIssues] = useState<string[]>([]);
  const [playoffTeams, setPlayoffTeams] = useState<PlayoffTeamCount>(12);
  const [playoffAutobids, setPlayoffAutobids] = useState(5);
  const [conferenceChampionsReceiveTopSeeds, setTopSeeds] = useState(true);
  const [progress, setProgress] = useState<CreationProgress>('idle');
  const [creationError, setCreationError] = useState<string | null>(null);

  const initializeFromPreview = useCallback((response: NewLeagueData) => {
    const preview = response.preview;
    if (!preview || !response.selectedYear) return;
    setSelectedYear(response.selectedYear);
    setSelectedTeam(null);
    setTeamSearch('');
    setAlignmentMode('historical');
    setConferencePlan(buildPreviewConferencePlan(preview));
    setPlanHistory([]);
    setConferenceScheduleIssues([]);
    setPlayoffTeams(preview.playoff.teams);
    setPlayoffAutobids(preview.playoff.conf_champ_autobids);
    setTopSeeds(preview.playoff.conf_champ_top_4);
    setCreationError(null);
    setProgress('idle');
    setRulesTab('alignment');
    setSection('program');
  }, []);

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [response, home] = await Promise.all([
        loadNewLeagueData(),
        loadHomeData(),
      ]);
      setData(response);
      setHasSavedLeague(Boolean(home.info));
      initializeFromPreview(response);
    } catch (error) {
      setLoadError(getErrorMessage(error, 'New dynasty data could not be loaded.'));
    } finally {
      setLoading(false);
    }
  }, [initializeFromPreview]);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    if (loading) return;
    const focusId = section === 'program' ? 'new-league-panel-program' : 'new-league-rules-content';
    const frame = window.requestAnimationFrame(() => {
      const field = reviewFocusId.current && document.getElementById(reviewFocusId.current);
      reviewFocusId.current = null;
      (field || document.getElementById(focusId))?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [loading, rulesTab, section]);

  const preview = data?.preview ?? null;
  const baselinePlan = useMemo(() => preview ? buildPreviewConferencePlan(preview) : null, [preview]);
  const effectivePlan = alignmentMode === 'custom' ? conferencePlan : baselinePlan;
  const resolvedPlan = useMemo(
    () => preview && effectivePlan ? resolvePreviewConferencePlan(preview, effectivePlan) : null,
    [effectivePlan, preview],
  );
  const eligibleConferences = resolvedPlan?.activeConferences.length ?? 0;
  const effectiveAutobids = Math.min(playoffAutobids, 10, eligibleConferences);
  const effectiveTopSeeds = conferenceChampionsReceiveTopSeeds && eligibleConferences >= 4;

  const changeYear = async (year: string) => {
    const requestId = ++previewRequestId.current;
    setPreviewLoading(true);
    setPendingYear(null);
    setYearError(null);
    try {
      const response = await loadNewLeagueData(year);
      if (requestId !== previewRequestId.current) return;
      setData(response);
      initializeFromPreview(response);
    } catch (error) {
      if (requestId !== previewRequestId.current) return;
      setYearError(getErrorMessage(error, `The ${year} season could not be loaded.`));
    } finally {
      if (requestId === previewRequestId.current) setPreviewLoading(false);
    }
  };

  const requestYearChange = (year: string) => {
    if (year === selectedYear) return;
    if (selectedTeam) setPendingYear(year);
    else void changeYear(year);
  };

  const invalidateAlignment = () => {
    setConferenceScheduleIssues([]);
    setCreationError(null);
  };

  const updatePlan = (next: CustomConferencePlan) => {
    setPlanHistory(history => [...history, conferencePlan].slice(-30));
    setConferencePlan(next);
    invalidateAlignment();
  };

  const undoPlan = () => {
    const previous = planHistory[planHistory.length - 1];
    if (!previous) return;
    setConferencePlan(previous);
    setPlanHistory(planHistory.slice(0, -1));
    invalidateAlignment();
  };

  const changeAlignmentMode = (mode: AlignmentMode) => {
    setAlignmentMode(mode);
    invalidateAlignment();
  };

  const structuralIssue = resolvedPlan?.issues[0];
  const issueTab: RulesTab = structuralIssue?.code === 'invalid_game_target' ? 'games' : 'alignment';
  const issueField = issueTab === 'games' && structuralIssue?.conferenceName
    ? conferenceGameFieldId(structuralIssue.conferenceName)
    : null;
  const alignmentIssue = structuralIssue?.message ?? conferenceScheduleIssues[0];
  const actionIssue = section === 'program' ? yearError : alignmentIssue ?? creationError;
  const busy = progress !== 'idle';
  const createReady = section === 'rules' && Boolean(selectedTeam) && !structuralIssue && !previewLoading;

  const showIssue = () => {
    if (rulesTab === issueTab && issueField) {
      document.getElementById(issueField)?.focus();
      return;
    }
    reviewFocusId.current = issueField;
    setRulesTab(issueTab);
  };

  const goToSection = (next: CreationSection) => {
    if (busy || previewLoading) return;
    if (canAccessCreationSection(next, Boolean(selectedTeam))) {
      setSection(next);
    }
  };

  const handleBack = () => {
    if (section === 'rules') setSection('program');
    else navigate(ROUTES.HOME);
  };

  const createLeague = async () => {
    if (!selectedTeam || !effectivePlan || !createReady || busy) return;
    setProgress('checking');
    setCreationError(null);
    setConferenceScheduleIssues([]);
    try {
      const validation = await validateNewLeagueConferencePlan(
        selectedYear,
        effectivePlan,
      );
      if (validation.issues.length) {
        setConferenceScheduleIssues(
          validation.issues.map(entry => entry.message),
        );
        window.requestAnimationFrame(() => {
          document.getElementById('new-league-action-issue')?.focus();
        });
        return;
      }

      setProgress('creating');
      await startNewLeague(buildInput(
        selectedYear,
        selectedTeam,
        alignmentMode,
        conferencePlan,
        playoffTeams,
        effectiveAutobids,
        effectiveTopSeeds,
      ));
      navigate(ROUTES.SET_STARTERS);
    } catch (error) {
      setCreationError(getErrorMessage(error, 'The dynasty could not be created.'));
      window.requestAnimationFrame(() => {
        document.getElementById('new-league-action-issue')?.focus();
      });
    } finally {
      setProgress('idle');
    }
  };

  if (loading) return (
    <PublicPageLayout mobileViewportConstrained>
      <Box role="status" sx={{ flex: 1, display: 'grid', placeContent: 'center', justifyItems: 'center', gap: 2 }}>
        <CircularProgress /><Typography>Loading setup…</Typography>
      </Box>
    </PublicPageLayout>
  );
  if (loadError || !data || !preview || !baselinePlan || !effectivePlan || !resolvedPlan) {
    return (
      <PublicPageLayout>
        <Box sx={{ py: 8, textAlign: 'center' }}>
          <Typography variant="h4">New dynasty could not be loaded</Typography>
          <Alert severity="error" sx={{ mt: 2, textAlign: 'left' }}>
            {loadError ?? 'New dynasty data is unavailable.'}
          </Alert>
          <Button variant="contained" onClick={loadInitialData} sx={{ mt: 2 }}>Retry</Button>
        </Box>
      </PublicPageLayout>
    );
  }

  const moves: ConferenceChange[] = preview.teams.flatMap(team => {
    const assignment = resolvedPlan.assignments[team.name];
    return assignment === team.conferenceName ? [] : [{
      teamName: team.name,
      fromConference: team.conferenceName ?? 'Independent',
      toConference: assignment ?? 'Independent',
    }];
  });
  moves.sort((left, right) =>
    Number(right.teamName === selectedTeam) - Number(left.teamName === selectedTeam) ||
    left.teamName.localeCompare(right.teamName),
  );
  const selectedConference = selectedTeam ? resolvedPlan.assignments[selectedTeam] : null;
  const manualTargets = Object.entries(effectivePlan.conferenceGames).flatMap(([name, setting]) =>
    setting.mode === 'manual' && name !== selectedConference && resolvedPlan.conferenceGames[name] !== undefined
      ? [{ name, games: setting.target }]
      : [],
  );

  const summary = (
    <NewLeagueSummary
      selectedYear={selectedYear}
      selectedTeam={selectedTeam}
      selectedConference={selectedConference}
      games={selectedConference ? resolvedPlan.conferenceGames[selectedConference] : undefined}
      alignmentMode={alignmentMode}
      moves={moves}
      manualTargets={manualTargets}
      playoffTeams={playoffTeams}
      playoffAutobids={effectiveAutobids}
      topSeeds={effectiveTopSeeds}
    />
  );

  return (
    <PublicPageLayout
      navigationDisabled={busy}
      mobileViewportConstrained
    >
      <Box sx={{
        width: '100%', flex: 1, minHeight: 0, display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) 320px' },
        gridTemplateRows: 'minmax(0, 1fr)', gap: 2,
      }}>
        <Paper variant="outlined" sx={{ minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <Tabs value={section} onChange={(_, next: CreationSection) => goToSection(next)} aria-label="Setup sections">
            {CREATION_SECTIONS.map(item => (
              <Tab key={item.id} value={item.id} label={item.label}
                id={`new-league-tab-${item.id}`} aria-controls={`new-league-panel-${item.id}`}
                disabled={!canAccessCreationSection(item.id, Boolean(selectedTeam)) || busy || previewLoading} />
            ))}
          </Tabs>
          {section === 'rules' && (
            <>
              <Divider />
              <Tabs value={rulesTab} onChange={(_, value: RulesTab) => setRulesTab(value)} aria-label="League rule sections">
                {RULES_TABS.map(tab => (
                  <Tab key={tab.id} value={tab.id} label={tab.label} disabled={busy}
                    id={`new-league-rules-tab-${tab.id}`} aria-controls="new-league-rules-content"
                    sx={{
                      minWidth: 0, px: { xs: 0.75, sm: 2 }, whiteSpace: 'normal',
                      flex: { xs: '1 1 0', sm: '0 0 auto' },
                    }} />
                ))}
              </Tabs>
            </>
          )}
          {section === 'program' && <Divider />}
          <Box role="tabpanel" id={`new-league-panel-${section}`} aria-labelledby={`new-league-tab-${section}`}
            tabIndex={section === 'program' ? -1 : undefined}
            sx={{
              flex: 1, minHeight: 0, outline: 'none',
              overflowY: section === 'program' || rulesTab === 'alignment' ? 'hidden' : 'auto',
              p: { xs: 1.5, sm: 2 },
            }}>
            {section === 'program' && (
              <ProgramSection
                years={data.years}
                selectedYear={selectedYear}
                preview={preview}
                selectedTeam={selectedTeam}
                search={teamSearch}
                loading={previewLoading}
                onYearChange={requestYearChange}
                onSearchChange={setTeamSearch}
                onSelect={team => {
                  setSelectedTeam(team);
                  setCreationError(null);
                }}
              />
            )}
            {section === 'rules' && (
              <Box role="tabpanel" id="new-league-rules-content" aria-labelledby={`new-league-rules-tab-${rulesTab}`}
                tabIndex={-1} sx={{ height: '100%', outline: 'none' }}>
                {rulesTab === 'alignment' && (
                  <AlignmentSection
                    preview={preview}
                    mode={alignmentMode}
                    plan={effectivePlan}
                    canUndo={planHistory.length > 0}
                    selectedTeam={selectedTeam}
                    disabled={busy}
                    onModeChange={changeAlignmentMode}
                    onPlanChange={updatePlan}
                    onUndo={undoPlan}
                    onReset={() => updatePlan(baselinePlan)}
                  />
                )}
                {rulesTab === 'games' && (
                  <ConferenceGamesSection
                    preview={preview}
                    plan={effectivePlan}
                    resolved={resolvedPlan}
                    disabled={busy}
                    custom={alignmentMode === 'custom'}
                    onCustomize={() => changeAlignmentMode('custom')}
                    onPlanChange={updatePlan}
                  />
                )}
                {rulesTab === 'postseason' && (
                  <PostseasonSection
                    teams={playoffTeams}
                    autobids={effectiveAutobids}
                    topSeeds={effectiveTopSeeds}
                    eligibleConferences={eligibleConferences}
                    disabled={busy}
                    onTeamsChange={value => {
                      setCreationError(null);
                      setPlayoffTeams(value);
                    }}
                    onAutobidsChange={value => {
                      setCreationError(null);
                      setPlayoffAutobids(value);
                    }}
                    onTopSeedsChange={value => {
                      setCreationError(null);
                      setTopSeeds(value);
                    }}
                  />
                )}
              </Box>
            )}
          </Box>
        </Paper>
        <Paper variant="outlined" sx={{ display: { xs: 'none', lg: 'block' }, minHeight: 0, overflowY: 'auto', p: 2.5 }}>
          {summary}
        </Paper>
      </Box>
      <NewLeagueActions
        section={section} selectedTeam={selectedTeam}
        ready={createReady} previewLoading={previewLoading} progress={progress} hasSavedLeague={hasSavedLeague}
        issue={actionIssue ?? null}
        onReviewIssue={section === 'rules' && alignmentIssue && (rulesTab !== issueTab || issueField) ? showIssue : undefined}
        onBack={handleBack} onSummary={() => setSummaryOpen(true)}
        onContinue={() => goToSection('rules')} onCreate={() => void createLeague()}
      />
      <Drawer
        anchor="bottom"
        open={summaryOpen}
        onClose={() => { if (!busy) setSummaryOpen(false); }}
        slotProps={{ paper: { sx: { maxHeight: '80dvh', p: 3 } } }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
          <Button onClick={() => setSummaryOpen(false)} disabled={busy}>Close summary</Button>
        </Box>
        <Box sx={{ minHeight: 0, overflowY: 'auto' }}>
          {summary}
        </Box>
      </Drawer>
      <Dialog
        open={pendingYear !== null}
        onClose={() => setPendingYear(null)}
        aria-labelledby="change-starting-year-heading"
        aria-describedby="change-starting-year-description"
      >
        <DialogTitle id="change-starting-year-heading">Start in {pendingYear}?</DialogTitle>
        <DialogContent>
          <DialogContentText id="change-starting-year-description">
            Changing the starting season clears your program selection and loads that season’s conference and playoff defaults.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPendingYear(null)} autoFocus>Keep {selectedYear}</Button>
          <Button variant="contained" onClick={() => { if (pendingYear) void changeYear(pendingYear); }}>
            Change season
          </Button>
        </DialogActions>
      </Dialog>
    </PublicPageLayout>
  );
};

export default NewLeague;
