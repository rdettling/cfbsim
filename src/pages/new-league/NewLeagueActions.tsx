import { Box, Button, CircularProgress, Typography } from '@mui/material';
import type { Info } from '../../types/domain';
import { getCreateActionLabel, type CreationProgress, type CreationSection } from './types';

export const NewLeagueActions = ({
  section, selectedTeam, selectedYear, ready, previewLoading, progress, savedLeagueInfo,
  onBack, onSummary, onContinue, onCreate,
}: {
  section: CreationSection;
  selectedTeam: string | null;
  selectedYear: string;
  ready: boolean;
  previewLoading: boolean;
  progress: CreationProgress;
  savedLeagueInfo: Info | null;
  onBack: () => void;
  onSummary: () => void;
  onContinue: () => void;
  onCreate: () => void;
}) => {
  const busy = progress !== 'idle';

  return (
    <Box sx={{ flexShrink: 0, borderTop: '1px solid', borderColor: 'divider', pt: 1.5 }}>
      {section === 'rules' && savedLeagueInfo && (
        <Typography color="warning.dark" variant="body2" sx={{ mb: 1 }}>
          Creating this dynasty replaces the saved {savedLeagueInfo.currentYear} {savedLeagueInfo.team} dynasty.
        </Typography>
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
        <Typography variant="body2" color="text.secondary" sx={{ display: { xs: 'none', lg: 'block' } }}>
          {selectedTeam ? `${selectedYear} · ${selectedTeam}` : 'Select a program to continue'}
        </Typography>
        {section === 'program' ? (
          <Button variant="contained" onClick={onContinue}
            aria-label="Continue to league rules" disabled={!selectedTeam || previewLoading || busy}>
            <Box component="span" sx={{ display: { xs: 'none', lg: 'inline' } }}>Continue to league rules</Box>
            <Box component="span" sx={{ display: { lg: 'none' } }}>Continue</Box>
          </Button>
        ) : (
          <Button variant="contained" onClick={onCreate} disabled={!ready || busy}
            startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined}>
            {getCreateActionLabel(progress, Boolean(savedLeagueInfo))}
          </Button>
        )}
      </Box>
    </Box>
  );
};
