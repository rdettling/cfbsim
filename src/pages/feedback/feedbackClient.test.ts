import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const input = { category: 'bug', message: 'The schedule does not advance.', email: '', website: '' };

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('VITE_FEEDBACK_API_URL', 'https://feedback.test/');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('feedback connection and submission', () => {
  it('waits through a cold-start response and checks actual API readiness', async () => {
    vi.useFakeTimers();
    const fetch = vi.fn().mockResolvedValueOnce(new Response('<html>Starting</html>', { status: 200 }))
      .mockResolvedValueOnce(Response.json({ ready: true }));
    vi.stubGlobal('fetch', fetch);
    const { connectFeedback } = await import('./feedbackClient');
    const ready = connectFeedback(new AbortController().signal);
    await vi.advanceTimersByTimeAsync(2000);
    await ready;
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls.every(call => call[0] === 'https://feedback.test/healthz')).toBe(true);
  });

  it('stops a failed connection after the readiness deadline', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => new Response('', { status: 503 })));
    const { connectFeedback } = await import('./feedbackClient');
    const result = connectFeedback(new AbortController().signal).catch(error => error);
    await vi.advanceTimersByTimeAsync(90_000);
    expect(await result).toBeInstanceOf(Error);
    expect((await result).message).toContain('Your message is still here');
  });

  it('cancels readiness polling when the page closes', async () => {
    vi.useFakeTimers();
    const fetch = vi.fn().mockResolvedValue(new Response('', { status: 503 }));
    vi.stubGlobal('fetch', fetch);
    const { connectFeedback } = await import('./feedbackClient');
    const controller = new AbortController();
    const result = connectFeedback(controller.signal).catch(error => error);
    await vi.advanceTimersByTimeAsync(0);
    controller.abort();
    expect((await result).name).toBe('AbortError');
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('sends only once with the submission ID and no credentials', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ sent: true }));
    vi.stubGlobal('fetch', fetch);
    const { sendFeedback } = await import('./feedbackClient');
    await sendFeedback(input, 'submission-id', new AbortController().signal);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith('https://feedback.test/feedback', expect.objectContaining({
      method: 'POST', credentials: 'omit', body: JSON.stringify(input),
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'submission-id' },
    }));
  });

  it.each([429, 502])('reports a %i failure without retrying the email', async status => {
    const fetch = vi.fn().mockResolvedValue(new Response('', { status }));
    vi.stubGlobal('fetch', fetch);
    const { sendFeedback } = await import('./feedbackClient');
    await expect(sendFeedback(input, 'id', new AbortController().signal)).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('does not treat a Render startup HTML response as a successful submission', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>Starting</html>')));
    const { sendFeedback } = await import('./feedbackClient');
    await expect(sendFeedback(input, 'id', new AbortController().signal)).rejects.toThrow();
  });

  it('keeps submission unavailable when the backend URL has not been configured', async () => {
    vi.stubEnv('VITE_FEEDBACK_API_URL', '');
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const { feedbackConfigured, connectFeedback } = await import('./feedbackClient');
    expect(feedbackConfigured).toBe(false);
    await expect(connectFeedback(new AbortController().signal)).rejects.toThrow('currently unavailable');
    expect(fetch).not.toHaveBeenCalled();
  });
});
