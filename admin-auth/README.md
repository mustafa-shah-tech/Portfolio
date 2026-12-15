# Local admin authentication (Task 73)

Isolated from the public Astro build and existing Wrangler config. Never deploy this worker or expose the loopback port through a tunnel. No R2 or remote D1.

From this directory, use an installed Wrangler CLI: `wrangler d1 migrations apply portfolio-admin-local --local --config wrangler.jsonc`, then `wrangler dev --local --config wrangler.jsonc`. Copy .dev.vars.example to .dev.vars and supply an existing Google OAuth web client with exact redirect http://127.0.0.1:8787/auth/callback and the owner's independently verified Google subject (not an email). Do not commit credentials. The owner must already have a configured client; no remote resources are provisioned here.

Open http://127.0.0.1:8787/auth/login. The callback exchanges the code server-side using PKCE and one-use D1 state, obtains identity from Google's authenticated UserInfo endpoint, and admits only the configured subject with verified email. Tokens are never returned to the browser. Session cookies are HttpOnly and SameSite=Lax, with hashed identifiers in D1 and one-hour expiry. HTTP cookies deliberately lack Secure for loopback compatibility; this is not production-ready. HTTPS and Secure cookies are mandatory before any hosted deployment. No admin editing or publishing routes are enabled.

Run dedicated tests with `node --test tests/admin-auth.test.mjs` from the repository root. Live Google sign-in requires owner credentials and is not exercised by mocked tests.

## Session and authorization (Task 74)

GET /auth/session returns a session-bound X-CSRF-Token header only to authenticated owners. Send that header and the exact local Origin on POST /auth/logout or POST /auth/rotate. Rotation atomically replaces the hashed session identifier, invalidates the old cookie and CSRF token, and never extends the original one-hour expiry. Reauthentication revokes the prior browser session. No CORS is enabled; cross-site login initiation and mutation requests are rejected when Fetch Metadata is present. The local HTTP-only cookie limitation remains intentional; do not deploy or tunnel this service. CI pins Wrangler 4.173.1 and rejects compatibility-date fallback. No changes to public hosting.
