import { createServer } from 'node:http';
import { createFeedbackHandler, readFeedbackConfig } from './feedback.ts';

const handler = createFeedbackHandler(readFeedbackConfig(process.env));
const port = Number(process.env.PORT || 3001);

const server = createServer(async (incoming, outgoing) => {
  try {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of incoming) {
      size += chunk.length;
      if (size > 16_384) {
        outgoing.writeHead(413, { 'Content-Type': 'application/json' });
        outgoing.end(JSON.stringify({ error: 'Request too large.' }));
        return;
      }
      chunks.push(Buffer.from(chunk));
    }
    const headers = new Headers();
    for (const [name, value] of Object.entries(incoming.headers)) {
      if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(',') : value);
    }
    const method = incoming.method || 'GET';
    const request = new Request(new URL(incoming.url || '/', 'http://localhost'), {
      method,
      headers,
      ...(method === 'GET' || method === 'HEAD' ? {} : { body: Buffer.concat(chunks) }),
    });
    // Render terminates TLS at its proxy. For local development use the socket.
    const clientIp = process.env.RENDER === 'true'
      ? headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown'
      : incoming.socket.remoteAddress || 'unknown';
    const response = await handler(request, clientIp);
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    outgoing.end(await response.text());
  } catch {
    outgoing.writeHead(500, { 'Content-Type': 'application/json' });
    outgoing.end(JSON.stringify({ error: 'Feedback unavailable.' }));
  }
});

server.requestTimeout = 30_000;
server.headersTimeout = 15_000;
server.listen(port, '0.0.0.0', () => console.log(`Feedback service listening on port ${port}`));
process.on('SIGTERM', () => { server.close(); });
