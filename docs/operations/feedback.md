# Feedback

The Feedback form accepts bug reports and suggestions at `/feedback` and
`/dynasty/feedback`. The [Info menu](../frontend/README.md#public-entry-workspace)
chooses the route for the current context. Delivery is independent of the
dynasty save.

## Delivery

The frontend remains a Render static site. `server/index.ts` is a separate,
single-process Render web service, declared on the free plan in `render.yaml`.
It uses Node 24's native TypeScript support and built-in HTTP/fetch APIs; no
database or additional runtime package is needed.

Opening Feedback starts a best-effort `/healthz` request to wake the service.
Submission waits up to about 90 seconds for readiness before sending. The form
keeps user input on errors and only shows success
after the API confirms Resend accepted the email. Acceptance does not guarantee
inbox delivery. The form does not queue messages after the visitor leaves.

Feedback goes to the inbox configured on the server as HTML and plain text. The recipient address is kept out of the frontend. Both
versions include the category, message, and reply contact. Visitor-provided
content is escaped before insertion into HTML. An optional visitor email
becomes `Reply-To`; visitors cannot choose the sender or recipient.
Messages are not stored in an application database or written to application
logs. Resend and the receiving mailbox process and retain emails according to
their own settings. In-memory rate counters and delivery hashes expire; these
are not feedback records.

## Render setup

1. Create a new Blueprint from this repository's `render.yaml`, or a Node web
   service using its commands and free plan. This creates only the feedback
   backend; keep the existing static site and its SPA rewrite.
2. Set `RESEND_API_KEY` on the backend to a dedicated sending key from the
   existing Resend account. Do not put it in a `VITE_` variable or commit it.
3. Set `FEEDBACK_FROM_EMAIL` to an address on a domain verified in Resend, such
   as `feedback@cfbsim.com` after verifying that domain. It need not be a mailbox.
   An already verified sending domain can also be used.
4. Set `FEEDBACK_TO_EMAIL` to the recipient address in the feedback service's
   environment. The Blueprint supplies the allowed production origins. Update
   `FEEDBACK_ALLOWED_ORIGINS` if the public site uses another hostname.
5. On the existing static site, set `VITE_FEEDBACK_API_URL` to the backend's
   actual HTTPS origin (no path), then rebuild the frontend. Confirm
   `/feedback` loads directly through the existing SPA fallback.
6. Send one real test message, confirm inbox receipt and Reply-To, and test
   again after the backend has slept. Browser QA with a mocked provider does
   not replace this deployment check.

Without `VITE_FEEDBACK_API_URL`, Feedback displays an unavailable notice. The backend fails startup if
any required email or origin setting is missing or invalid.

## Abuse and retries

The service validates exact input, limits bodies to 16 KiB and messages to
5,000 characters, checks allowed browser origins, and discards a honeypot.
It allows five attempts per visitor per 15 minutes, 20 globally per hour, and
50 globally per day. The global counters also bound delivery attempts from
clients that forge origin or IP headers. Origin checks are not authentication.
Counters reset when the free service restarts; they are best-effort protection,
not a durable billing cap or a substitute for provider quota monitoring.

The browser reuses a UUID for retries of unchanged content. The service coalesces
in-flight duplicates and sends the UUID as a Resend idempotency key. Resend
retains idempotency keys for 24 hours, including across service restarts. No
automatic POST retries occur. Only readiness probes retry automatically.

## Local verification

Set backend variables from `.env.example`, allowing the local frontend origin
in `FEEDBACK_ALLOWED_ORIGINS`, then run `npm run feedback:start`. Run Vite with
`VITE_FEEDBACK_API_URL=http://localhost:3001 npm run dev`. Sending from this setup
uses real Resend delivery; automated tests inject a fake provider and do not
send email.

Run `npx vitest run server/feedback.test.ts src/pages/feedback/feedbackClient.test.ts`,
`npm run typecheck`, and `npm run build` after changes. Inspect desktop and
mobile Feedback, shared header, game navigation, slow connection, provider
failure, input retention, success, and direct `/feedback` navigation.
