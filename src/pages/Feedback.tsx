import { useEffect } from 'react';
import { Button, Paper, Stack, Typography } from '@mui/material';
import { PublicPageLayout } from '../components/layout/PublicPageLayout';
import { FeedbackForm } from './feedback/FeedbackForm';
import { FEEDBACK_EMAIL_URL, feedbackConfigured } from './feedback/feedbackClient';

const Feedback = () => {
  useEffect(() => {
    document.title = 'Feedback | CFB Sim';
    return () => { document.title = 'CFBSim'; };
  }, []);

  return (
    <PublicPageLayout
      title="Feedback"
      description="Report a bug or suggest an improvement. For bugs, include the steps to reproduce and your browser or device."
    >
      <Paper
        variant="outlined"
        sx={{ maxWidth: 720, minHeight: 0, display: 'flex', flexDirection: 'column' }}
      >
        {feedbackConfigured ? <FeedbackForm /> : (
          <Stack spacing={1.5} sx={{ p: 2, alignItems: 'flex-start' }}>
            <Typography variant="body2" color="text.secondary">The feedback form is currently unavailable.</Typography>
            <Button href={FEEDBACK_EMAIL_URL} variant="contained">Email feedback</Button>
          </Stack>
        )}
      </Paper>
    </PublicPageLayout>
  );
};

export default Feedback;
