const API_URL = import.meta.env.VITE_FEEDBACK_API_URL?.replace(/\/$/, '');

export const FEEDBACK_EMAIL_URL = 'mailto:ryandettling1@gmail.com?subject=CFB%20Sim%20feedback';

export interface FeedbackMessage {
  category: string;
  message: string;
  email: string;
  website: string;
}

export const feedbackConfigured = Boolean(API_URL);

// A health request can wake Render without risking a repeated email submission.
export const connectFeedback = async (signal: AbortSignal): Promise<void> => {
  if (!API_URL) throw new Error('The feedback form is unavailable. Please use the email link below.');
  const deadline = Date.now() + 90_000;
  while (!signal.aborted && Date.now() < deadline) {
    try {
      const response = await fetch(`${API_URL}/healthz`, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
        credentials: 'omit',
        cache: 'no-store',
      });
      if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
        const body: unknown = await response.json();
        if (typeof body === 'object' && body !== null && 'ready' in body && body.ready === true) return;
      }
    } catch {
      if (signal.aborted) throw signal.reason;
    }
    await new Promise<void>((resolve, reject) => {
      const onAbort = () => { clearTimeout(timer); reject(signal.reason); };
      const timer = setTimeout(() => {
        signal.removeEventListener('abort', onAbort);
        resolve();
      }, 2000);
      signal.addEventListener('abort', onAbort, { once: true });
    });
  }
  if (signal.aborted) throw signal.reason;
  throw new Error('Could not connect. Your message is still here. Try again or use the email link below.');
};

export const sendFeedback = async (
  feedback: FeedbackMessage,
  requestId: string,
  signal: AbortSignal,
) => {
  if (!API_URL) throw new Error('The feedback form is unavailable. Please use the email link below.');
  let response: Response;
  try {
    response = await fetch(`${API_URL}/feedback`, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': requestId },
      body: JSON.stringify(feedback),
      signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]),
    });
  } catch {
    throw new Error('Delivery could not be confirmed. Your message is still here. Please try again or use the email link below.');
  }
  if (!response.ok) {
    if (response.status === 429) throw new Error('Too many messages right now. Please try again later or email me directly.');
    throw new Error('Feedback could not be sent. Your message is still here. Try again or use the email link below.');
  }
  const body: unknown = await response.json();
  if (typeof body !== 'object' || body === null || !('sent' in body) || body.sent !== true) {
    throw new Error('Delivery could not be confirmed. Your message is still here. Please try again.');
  }
};
