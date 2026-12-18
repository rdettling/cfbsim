import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { createFeedbackHandler, readFeedbackConfig, type FeedbackConfig } from './feedback';

const config: FeedbackConfig = {
  apiKey: 'test-key', from: 'feedback@cfbsim.com', to: 'owner@example.com', origins: ['https://cfbsim.com'],
};
const input = { category: 'bug', message: 'The recruiting page freezes when I advance.', email: 'player@example.com', website: '' };
const request = (body: object = input, id: string = randomUUID(), origin = 'https://cfbsim.com') => new Request('https://feedback.test/feedback', {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json', 'Idempotency-Key': id },
  body: JSON.stringify(body),
});
const provider = () => vi.fn<typeof fetch>().mockImplementation(async () => Response.json({ id: 'email-123' }));

describe('feedback delivery', () => {
  it('uses the configured recipient and visitor Reply-To, with escaped HTML and a plain-text version', async () => {
    const send = provider();
    const handler = createFeedbackHandler(config, send);
    const id = randomUUID();
    const message = 'First line.\r\n\r\n<img src=x onerror=alert(1)> & details.';
    const response = await handler(request({ ...input, message }, id), 'visitor');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ sent: true });
    expect(response.headers.get('access-control-allow-origin')).toBe('https://cfbsim.com');
    const options = send.mock.calls[0][1]!;
    expect(options.headers).toMatchObject({ 'Idempotency-Key': `cfbsim-feedback/${id}` });
    const email = JSON.parse(options.body as string);
    expect(email).toEqual({
      from: config.from, to: [config.to], subject: 'CFB Sim — Bug report',
      text: `CFB Sim feedback\nBug report\n\nMessage\n${message}\n\nReply email: player@example.com`,
      html: expect.any(String),
      reply_to: 'player@example.com',
    });
    expect(email.html).toContain('First line.<br><br>&lt;img src=x onerror=alert(1)&gt; &amp; details.');
    expect(email.html).toContain('player@example.com');
    expect(email.html).not.toContain('<img');
  });

  it('accepts feedback without a reply address', async () => {
    const send = provider();
    const response = await createFeedbackHandler(config, send)(request({ ...input, email: '' }), 'visitor');
    expect(response.status).toBe(200);
    const email = JSON.parse(send.mock.calls[0][1]!.body as string);
    expect(email).not.toHaveProperty('reply_to');
    expect(email.text).toContain('Reply email: Not provided');
    expect(email.html).toContain('Not provided');
  });

  it.each([
    { ...input, category: 'invalid' }, { ...input, message: 'short' },
    { ...input, message: 'x'.repeat(5001) }, { ...input, email: 'bad\r\nBcc: victim@example.com' },
    { ...input, to: 'attacker@example.com' }, { ...input, website: 1 },
  ])('rejects invalid or injected fields before delivery', async body => {
    const send = provider();
    expect((await createFeedbackHandler(config, send)(request(body), 'visitor')).status).toBe(400);
    expect(send).not.toHaveBeenCalled();
  });

  it('rejects disallowed origins and malformed IDs', async () => {
    const send = provider();
    const handler = createFeedbackHandler(config, send);
    const blocked = await handler(request(input, randomUUID(), 'https://untrusted.test'), 'visitor');
    expect(blocked.status).toBe(403);
    expect(blocked.headers.has('access-control-allow-origin')).toBe(false);
    expect((await handler(request(input, 'invalid'), 'visitor')).status).toBe(400);
    expect(send).not.toHaveBeenCalled();
  });

  it('supports preflight and a ready probe without sending an email', async () => {
    const send = provider();
    const handler = createFeedbackHandler(config, send);
    const preflight = await handler(new Request('https://feedback.test/feedback', {
      method: 'OPTIONS', headers: { Origin: 'https://cfbsim.com' },
    }), 'visitor');
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('access-control-allow-headers')).toContain('Idempotency-Key');
    const health = await handler(new Request('https://feedback.test/healthz'), 'visitor');
    expect(await health.json()).toEqual({ ready: true });
    expect(send).not.toHaveBeenCalled();
  });

  it('discards honeypot submissions without calling the email service', async () => {
    const send = provider();
    expect((await createFeedbackHandler(config, send)(request({ ...input, website: 'spam.test' }), 'visitor')).status).toBe(200);
    expect(send).not.toHaveBeenCalled();
  });

  it('coalesces concurrent retries and rejects reuse of an ID for different content', async () => {
    const send = provider();
    const handler = createFeedbackHandler(config, send);
    const id = randomUUID();
    const responses = await Promise.all([handler(request(input, id), 'visitor'), handler(request(input, id), 'visitor')]);
    expect(responses.map(response => response.status)).toEqual([200, 200]);
    expect(send).toHaveBeenCalledTimes(1);
    expect((await handler(request({ ...input, message: 'A different message here' }, id), 'visitor')).status).toBe(409);
  });

  it('reports provider failure and retries with the same provider idempotency key', async () => {
    const send = provider().mockRejectedValueOnce(new Error('timeout'));
    const handler = createFeedbackHandler(config, send);
    const id = randomUUID();
    expect((await handler(request(input, id), 'visitor')).status).toBe(502);
    expect((await handler(request(input, id), 'visitor')).status).toBe(200);
    expect(send.mock.calls[0][1]!.headers).toEqual(send.mock.calls[1][1]!.headers);
  });

  it('does not confirm delivery for an unexpected provider response', async () => {
    const send = provider().mockResolvedValueOnce(Response.json({ unexpected: true }));
    expect((await createFeedbackHandler(config, send)(request(), 'visitor')).status).toBe(502);
  });

  it('limits visitors and expires their counters', async () => {
    let time = 0;
    const handler = createFeedbackHandler(config, provider(), () => time);
    for (let i = 0; i < 5; i++) expect((await handler(request(), 'visitor')).status).toBe(200);
    expect((await handler(request(), 'visitor')).status).toBe(429);
    time = 900_001;
    expect((await handler(request(), 'visitor')).status).toBe(200);
  });

  it('caps global volume even when visitor addresses change', async () => {
    const send = provider();
    const handler = createFeedbackHandler(config, send);
    for (let i = 0; i < 20; i++) expect((await handler(request(), `visitor-${i}`)).status).toBe(200);
    expect((await handler(request(), 'another-visitor')).status).toBe(429);
    expect(send).toHaveBeenCalledTimes(20);
  });

  it('requires server configuration and exact origins before startup', () => {
    expect(() => readFeedbackConfig({})).toThrow('required');
    expect(() => readFeedbackConfig({
      RESEND_API_KEY: 'test', FEEDBACK_FROM_EMAIL: config.from, FEEDBACK_TO_EMAIL: config.to,
      FEEDBACK_ALLOWED_ORIGINS: 'https://cfbsim.com/path',
    })).toThrow('exact');
  });
});
