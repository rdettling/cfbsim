import { Alert, Paper, Stack, Typography } from '@mui/material';
import { FeedbackForm } from './feedback/FeedbackForm';
import { feedbackConfigured } from './feedback/feedbackClient';

const Feedback = () => (
  <Stack spacing={2} sx={{ minHeight: 0 }}>
    <Typography color="text.secondary" sx={{ flexShrink: 0 }}>
      Report a bug or suggest an improvement. For bugs, include the steps to reproduce and your browser or device.
    </Typography>
    {feedbackConfigured ? (
      <Paper variant="outlined" sx={{ minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <FeedbackForm />
      </Paper>
    ) : (
      <Alert severity="info">The feedback form is currently unavailable.</Alert>
    )}
  </Stack>
);

export default Feedback;
