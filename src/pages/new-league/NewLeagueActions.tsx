import { Box, Button, CircularProgress, Typography } from '@mui/material';
import { getCreateActionLabel, type CreationProgress, type CreationSection } from './types';

export const NewLeagueActions = ({
  section, selectedTeam, ready, previewLoading, progress, hasSavedLeague, issue,
  onBack, onSummary, onContinue, onCreate, onReviewIssue,
}: {
  section: CreationSection;
  selectedTeam: string | null;
  ready: boolean;
  previewLoading: boolean;
  progress: CreationProgress;
  hasSavedLeague: boolean;
  issue: string | null;
  onBack: () => void;
  onSummary: () => void;
  onContinue: () => void;
  onCreate: () => void;
  onReviewIssue?: () => void;
}) => {
  const busy = progress !== 'idle';

  return (
    <Box sx={{ flexShrink: 0, borderTop: '1px solid', borderColor: 'divider', pt: 1.5 }}>
      {issue && (
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1, mb: 1 }}>
          <Typography id="new-league-action-issue" role="alert" tabIndex={-1} color="error.main" variant="body2">
            {issue}
          </Typography>
          {onReviewIssue && (
            <Button size="small" sx={{ flexShrink: 0 }} onClick={onReviewIssue}>Review setting</Button>
          )}
        </Box>
      )}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Button onClick={onBack} disabled={busy} sx={{ minWidth: 'auto', px: 1 }}
          aria-label={section === 'program' ? 'Back to home' : 'Back'}>
          {section === 'program' ? <>
            <Box component="span" sx={{ display: { xs: 'none', lg: 'inline' } }}>Back to home</Box>
            <Box component="span" sx={{ display: { lg: 'none' } }}>Back</Box>
          </> : 'Back'}
        </Button>
        <Button onClick={onSummary} disabled={busy || previewLoading}
          sx={{ display: { lg: 'none' }, minWidth: 'auto', px: 1 }}>
          Summary
        </Button>
        <Box sx={{ flex: 1 }} />
        {section === 'program' ? (
          <Button variant="contained" onClick={onContinue}
            aria-label="Continue to league rules" disabled={!selectedTeam || previewLoading || busy}>
            <Box component="span" sx={{ display: { xs: 'none', lg: 'inline' } }}>Continue to league rules</Box>
            <Box component="span" sx={{ display: { lg: 'none' } }}>Continue</Box>
          </Button>
        ) : (
          <Button variant="contained" onClick={onCreate} disabled={!ready || busy}
            aria-describedby={issue ? 'new-league-action-issue' : undefined}
            startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined}>
            {getCreateActionLabel(progress, hasSavedLeague)}
          </Button>
        )}
      </Box>
    </Box>
  );
};
