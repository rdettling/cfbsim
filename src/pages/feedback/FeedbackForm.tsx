import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Alert, Box, Button, CircularProgress, Link, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { connectFeedback, FEEDBACK_EMAIL_URL, sendFeedback } from './feedbackClient';

export const FeedbackForm = () => {
  const [category, setCategory] = useState('bug');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [phase, setPhase] = useState<'idle' | 'connecting' | 'sending'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const submission = useRef<{ payload: string; id: string } | null>(null);
  const status = useRef<HTMLDivElement>(null);
  const busy = phase !== 'idle';
  const locked = useRef(false);

  useEffect(() => {
    const abort = new AbortController();
    controller.current = abort;
    // Waking the server is best effort until the user actually submits.
    void connectFeedback(abort.signal).catch(() => {});
    return () => { abort.abort(); };
  }, []);

  useEffect(() => {
    if (!busy) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [busy]);

  useEffect(() => {
    if (error || sent) status.current?.focus();
  }, [error, sent]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (locked.current || !controller.current) return;
    locked.current = true;
    setError(null);
    setSent(false);
    const feedback = { category, message: message.trim(), email: email.trim(), website };
    const payload = JSON.stringify(feedback);
    if (submission.current?.payload !== payload) submission.current = { payload, id: crypto.randomUUID() };
    try {
      setPhase('connecting');
      await connectFeedback(controller.current.signal);
      setPhase('sending');
      await sendFeedback(feedback, submission.current.id, controller.current.signal);
      setMessage('');
      setEmail('');
      submission.current = null;
      setSent(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Feedback could not be sent. Please try again.');
    } finally {
      locked.current = false;
      setPhase('idle');
    }
  };

  return (
    <Box component="form" onSubmit={handleSubmit} aria-label="Send feedback" aria-busy={busy}
      sx={{ minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <Stack spacing={2} sx={{ minHeight: 0, overflowY: { lg: 'auto' }, p: { xs: 2, sm: 2.5 } }}>
        <TextField
          select label="Feedback type" value={category}
          onChange={event => setCategory(event.target.value)} disabled={busy} fullWidth
        >
          <MenuItem value="bug">Bug report</MenuItem>
          <MenuItem value="suggestion">Suggestion</MenuItem>
          <MenuItem value="other">Other</MenuItem>
        </TextField>
        <TextField
          label="Message" value={message} onChange={event => setMessage(event.target.value)}
          required multiline minRows={4} fullWidth disabled={busy}
          slotProps={{ htmlInput: { minLength: 10, maxLength: 5000 } }}
          helperText="10–5,000 characters. Include enough detail for me to understand your feedback."
        />
        <TextField
          label="Your email (optional)" type="email" autoComplete="email"
          value={email} onChange={event => setEmail(event.target.value)} fullWidth disabled={busy}
          slotProps={{ htmlInput: { maxLength: 254 } }} helperText="Only needed if you’d like a reply."
        />
        <Box
          aria-hidden="true"
          sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)' }}
        >
          <label>
            Website
            <input name="website" value={website} onChange={event => setWebsite(event.target.value)} tabIndex={-1} autoComplete="off" />
          </label>
        </Box>
        <Typography variant="body2" color="text.secondary">
          Your message and optional email are sent to Ryan by email. Please don’t include passwords or sensitive information.
        </Typography>
        <Box ref={status} tabIndex={-1}>
          {error && <Alert severity="error">{error}</Alert>}
          {sent && <Alert severity="success" role="status">Thanks! Your feedback has been sent.</Alert>}
          {busy && <Typography role="status" color="text.secondary">
            {phase === 'connecting' ? 'Connecting… your message is still here. This can take about a minute.' : 'Sending your feedback…'}
            {' '}Please keep this page open until sending finishes.
          </Typography>}
        </Box>
      </Stack>
      <Stack direction="row" useFlexGap spacing={1.5} sx={{
        alignItems: 'center', flexWrap: 'wrap', flexShrink: 0, px: { xs: 2, sm: 2.5 }, py: 1.5,
        borderTop: '1px solid', borderColor: 'divider',
      }}>
        <Button
          type="submit" variant="contained" disabled={busy}
          startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          {busy ? 'Sending…' : 'Send feedback'}
        </Button>
        <Link href={FEEDBACK_EMAIL_URL}>Prefer email? Contact me directly</Link>
      </Stack>
    </Box>
  );
};
