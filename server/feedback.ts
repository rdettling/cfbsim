import { createHash } from 'node:crypto';

export interface FeedbackConfig {
  apiKey: string;
  from: string;
  to: string;
  origins: string[];
}

interface FeedbackInput {
  category: 'bug' | 'suggestion' | 'other';
  message: string;
  email: string;
  website: string;
}

const CATEGORY_LABELS = { bug: 'Bug report', suggestion: 'Suggestion', other: 'Other' };
const EMAIL = /^[^\s@<>\r\n]+@[^\s@<>\r\n]+\.[^\s@<>\r\n]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const readFeedbackConfig = (env: NodeJS.ProcessEnv): FeedbackConfig => {
  const { RESEND_API_KEY, FEEDBACK_FROM_EMAIL, FEEDBACK_TO_EMAIL, FEEDBACK_ALLOWED_ORIGINS } = env;
  if (!RESEND_API_KEY || !FEEDBACK_FROM_EMAIL || !FEEDBACK_TO_EMAIL || !FEEDBACK_ALLOWED_ORIGINS) {
    throw new Error('RESEND_API_KEY, FEEDBACK_FROM_EMAIL, FEEDBACK_TO_EMAIL, and FEEDBACK_ALLOWED_ORIGINS are required.');
  }
  if (!EMAIL.test(FEEDBACK_FROM_EMAIL) || !EMAIL.test(FEEDBACK_TO_EMAIL)) throw new Error('Feedback sender and recipient must be email addresses.');
  const origins = FEEDBACK_ALLOWED_ORIGINS.split(',').map(origin => origin.trim());
  for (const origin of origins) {
    const url = new URL(origin);
    if (url.origin !== origin || !['http:', 'https:'].includes(url.protocol)) throw new Error('Allowed origins must be exact HTTP(S) origins.');
  }
  return { apiKey: RESEND_API_KEY, from: FEEDBACK_FROM_EMAIL, to: FEEDBACK_TO_EMAIL, origins };
};

const parseFeedback = (value: unknown): FeedbackInput | null => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (Object.keys(record).sort().join(',') !== 'category,email,message,website') return null;
  const { category, message, email, website } = record;
  if (category !== 'bug' && category !== 'suggestion' && category !== 'other') return null;
  if (typeof message !== 'string' || message.trim().length < 10 || message.length > 5000) return null;
  if (typeof email !== 'string' || email.length > 254 || (email !== '' && !EMAIL.test(email))) return null;
  if (typeof website !== 'string' || website.length > 500) return null;
  return { category, message: message.trim(), email, website };
};

// Visitor-provided values are inserted only as text, with line breaks preserved.
const escapeHtmlText = (value: string): string =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

const formatFeedbackEmail = ({ category, message, email }: FeedbackInput) => {
  const label = CATEGORY_LABELS[category];
  const replyEmail = email || 'Not provided';

  return {
    subject: `CFB Sim — ${label}`,
    text: `CFB Sim feedback
${label}

Message
${message}

Reply email: ${replyEmail}`,
    html: `<!doctype html>
<html lang="en">
<body style="margin:0;padding:0;background:#f4f6f8;color:#17212b;font:16px/1.55 Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="background:#f4f6f8;">
  <tr>
    <td align="center" style="padding:24px 16px;">
      <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border:1px solid #d8dee4;border-top:3px solid #285f7f;border-radius:8px;">
        <tr>
          <td style="padding:20px 24px;border-bottom:1px solid #d8dee4;">
            <p style="margin:0 0 5px;color:#285f7f;font-size:14px;font-weight:bold;">CFB Sim feedback</p>
            <h1 style="margin:0;font-size:23px;line-height:1.25;">${label}</h1>
          </td>
        </tr>
        <tr>
          <td style="padding:20px 24px;">
            <h2 style="margin:0 0 8px;font-size:14px;">Message</h2>
            <p style="margin:0;overflow-wrap:anywhere;word-wrap:break-word;">${escapeHtmlText(message).replace(/\r\n?|\n/g, '<br>')}</p>
          </td>
        </tr>
        <tr>
          <td style="padding:14px 24px;border-top:1px solid #d8dee4;background:#f4f6f8;font-size:14px;overflow-wrap:anywhere;word-wrap:break-word;">
            <strong>Reply email</strong><br><span style="color:#5c6975;">${escapeHtmlText(replyEmail)}</span>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`,
  };
};

// One process on the free Render instance. Counters expire and reset on restart.
export const createFeedbackHandler = (
  config: FeedbackConfig,
  send: typeof fetch = fetch,
  now: () => number = Date.now,
) => {
  const limits = new Map<string, { count: number; expires: number }>();
  const deliveries = new Map<string, { hash: string; expires: number; result: Promise<boolean> }>();
  const consume = (key: string, maximum: number, window: number) => {
    const previous = limits.get(key);
    if (!previous || previous.expires <= now()) {
      limits.set(key, { count: 1, expires: now() + window });
      return true;
    }
    if (previous.count >= maximum) return false;
    previous.count += 1;
    return true;
  };

  return async (request: Request, clientIp: string): Promise<Response> => {
    const origin = request.headers.get('origin');
    const allowed = origin !== null && config.origins.includes(origin);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      Vary: 'Origin',
      ...(allowed ? { 'Access-Control-Allow-Origin': origin } : {}),
    };
    const json = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers });
    const path = new URL(request.url).pathname;
    if (path === '/healthz' && request.method === 'GET') return json(200, { ready: true });
    if (path !== '/feedback') return json(404, { error: 'Not found.' });
    if (!allowed) return json(403, { error: 'Origin not allowed.' });
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: {
        ...headers,
        'Access-Control-Allow-Methods': 'POST',
        'Access-Control-Allow-Headers': 'Content-Type, Idempotency-Key',
        'Access-Control-Max-Age': '600',
      } });
    }
    if (request.method !== 'POST') return json(405, { error: 'Method not allowed.' });
    if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return json(415, { error: 'JSON required.' });
    const id = request.headers.get('idempotency-key');
    if (!id || !UUID.test(id)) return json(400, { error: 'A valid submission ID is required.' });
    let raw: unknown;
    try { raw = await request.json(); } catch { return json(400, { error: 'Invalid JSON.' }); }
    const input = parseFeedback(raw);
    if (!input) return json(400, { error: 'Invalid feedback.' });
    if (input.website) return json(200, { sent: true });

    for (const [key, entry] of limits) if (entry.expires <= now()) limits.delete(key);
    for (const [key, entry] of deliveries) if (entry.expires <= now()) deliveries.delete(key);
    const hash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
    const previous = deliveries.get(id);
    if (previous && previous.hash !== hash) return json(409, { error: 'Submission ID already used.' });
    if (previous) return await previous.result ? json(200, { sent: true }) : json(502, { error: 'Email unavailable.' });

    // Global caps protect the shared email quota even if callers spoof headers.
    if (!consume('hour', 20, 3600_000) || !consume('day', 50, 86400_000) ||
        !consume(`ip:${clientIp}`, 5, 900_000)) {
      return json(429, { error: 'Please try again later.' });
    }
    const result = (async () => {
      try {
        const response = await send('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.apiKey}`,
            'Content-Type': 'application/json',
            'Idempotency-Key': `cfbsim-feedback/${id}`,
          },
          body: JSON.stringify({
            from: config.from,
            to: [config.to],
            ...formatFeedbackEmail(input),
            ...(input.email ? { reply_to: input.email } : {}),
          }),
          signal: AbortSignal.timeout(15_000),
        });
        if (!response.ok) return false;
        const body: unknown = await response.json();
        return typeof body === 'object' && body !== null && 'id' in body && typeof body.id === 'string';
      } catch { return false; }
    })();
    deliveries.set(id, { hash, expires: now() + 86400_000, result });
    const success = await result;
    // Provider idempotency protects retries after an ambiguous timeout or restart.
    if (!success) deliveries.delete(id);
    return success ? json(200, { sent: true }) : json(502, { error: 'Email unavailable.' });
  };
};
