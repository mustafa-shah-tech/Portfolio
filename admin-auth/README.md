# Portfolio admin authentication

The [V2 tracker](../docs/portfolio-admin-v2.md) records the baseline, architecture, backup verification and phase acceptance. The authenticated shell stores theme and sidebar choices in the current browser. **Appearance** offers Dark, Light and System. **Search admin** opens with `Ctrl+K` or `Command+K` and includes admin destinations and project and article titles. The index is fetched only for an authorized session.

The dashboard renders curated counts from the portfolio source. It loads owner-scoped D1 draft totals, verified publication records and audit activity after navigation. GitHub workflow records and website analytics load separately. An unavailable or unconfigured integration is shown as such.

In **Projects**, use **Create project** or select a curated project, then preview and save the private draft. Use **Archived** to find drafts you want to restore. The workspace preserves published slugs. Removing an archived, never-published draft keeps a private tombstone to prevent stale forms from reusing its slug. The published portfolio still uses reviewed repository changes.

Before releasing the article workspace, verify a fresh private export and apply `0020_article_revisions.sql`. The migration adds optional draft metadata, backfills the current revision for existing article drafts, and records future draft revisions automatically. In **Articles**, edit the Markdown and metadata, preview, then save. A restored revision becomes a new private draft revision. Archived entries can be restored from the visibility filter. Scheduled publication is deferred.

In **CV and résumé**, edit the narrative and use **Print saved CV** to open the private printable document. The printable view uses the approved portfolio sections and omits channels marked hidden in the saved contact draft. The browser can save the document as PDF. The existing **Download draft data** action supplies the narrative for the documented PDF generator.

Apply `0021_media_metadata.sql` after verifying an export and before releasing the media library. The library keeps the existing PNG limits and stores alt text and captions in D1. A referenced asset cannot be deleted. To replace an image, upload the replacement and select it in each applicable draft. Article revision snapshots retain their asset references so historical previews remain usable.

Apply `0022_seo_page_drafts.sql` after verifying an export and before releasing the SEO workspace. In **SEO**, choose a portfolio page, edit metadata and inspect the search and social previews. **Check live page** reads the fixed public page, checks its canonical and JSON-LD, and samples internal links. Saved metadata stays private until reviewed publication.

Apply `0023_content_publications.sql` after verifying an export. The hosted **Portfolio content** section reviews saved About biography, skills, certificates and page SEO drafts together. It writes only `src/data/portfolio-content.json` on a publication branch and opens a pull request. The separate CV narrative flow retains its previous review behavior. An SEO draft that uses private media needs a public asset adapter before it can be approved.

Choose saved **Project drafts** to review. Existing projects keep their public slugs and repository identity. New projects require a full case study, technologies and highlights before they can create a public route. The review shows the exact repository data used by the public builds.

Choose saved **Article drafts** to publish editorial content at the existing or new article slug. The public renderer escapes raw HTML and accepts HTTPS links. The blog listing, search filters, related entries, feed and sitemap include the released drafts. Article unpublishing requires additional review support.

Select **Private images to make public** only for assets intended for the live portfolio. Public PNGs need saved alt text and may be up to 32 KiB each. Select referenced project, article and social images in the same review unless they already have a public release. The static builds serve only explicitly released images. The total reviewed content file is limited to 90,000 bytes. Neither the private filename nor storage credentials are included.

**Experience and education** publishes approved dates and notes over the existing records. **Contact and social links on the website** publishes visible channels and their ordering. Hidden draft values are excluded from the release file. Existing downloadable PDF files and older repository revisions may still contain previously published details.

Set the existing repository-scoped publishing token as the Worker secret `GITHUB_PUBLISH_TOKEN` in Cloudflare and enable `ADMIN_PUBLISHING=enabled`. Scope the token to **mustafa-shah-tech/Portfolio** with Contents and Pull requests read/write and Actions read. Use normal GitHub review and merge controls after checks pass. **Check release** reads the pull request, workflow and manifest release marker on both public hosts. Confirm the changed content on its public route before accepting the publication. [GitHub contents API](https://docs.github.com/en/rest/repos/contents#create-or-update-file-contents) [GitHub pull request API](https://docs.github.com/en/rest/pulls/pulls#create-a-pull-request)

**Deployments** checks both fixed public hosts and reports the observed HTTP status, canonical and release marker. GitHub workflow records are public. When GitHub withholds run details, the official main-branch workflow badge supplies the workflow status and a link. Live checks are reused for one minute per isolate.

For optional direct Cloudflare deployment records, create a custom API token scoped to the portfolio account. Select **Individual Workers Metadata Read-Only** for `portfolio` and `portfolio-admin` where the token editor supports per-Worker scope. Otherwise select the account-level **Workers Metadata Read-Only** permission and restrict the token to this account. The deployments endpoint accepts these permissions. Set `CLOUDFLARE_MONITOR_ACCOUNT` to the account ID in the existing Worker's variables. Enter the token privately in the Cloudflare dashboard as an encrypted Worker secret named `CLOUDFLARE_MONITOR_TOKEN`, or use `wrangler secret put CLOUDFLARE_MONITOR_TOKEN --config admin-auth/wrangler.hosted.jsonc` and enter it at the prompt. Open **Deployments** and compare the returned version IDs and traffic percentages with Cloudflare. [Cloudflare deployments API](https://developers.cloudflare.com/api/workers/deployments/methods/list/) [Create API tokens](https://developers.cloudflare.com/fundamentals/api/get-started/create-token/)

**Analytics** uses the public Portfolio repository endpoints for repository metrics. For an existing Cloudflare Web Analytics site, set `CLOUDFLARE_ANALYTICS_ACCOUNT` and `CLOUDFLARE_ANALYTICS_SITE` to the account and site IDs. Store an Analytics Read token as `CLOUDFLARE_ANALYTICS_TOKEN`. Confirm the report against the provider dashboard before accepting it. The report compares completed UTC days and exports observed aggregate rows. [Cloudflare Web Analytics](https://developers.cloudflare.com/web-analytics/about/) [GitHub repository languages](https://docs.github.com/en/rest/repos/repos#list-repository-languages)

## Hosted password sign-in

The hosted Worker uses `wrangler.hosted.jsonc` and the existing `portfolio-admin` D1 database. The local OAuth configuration below is only for loopback development. The hosted password hash remains a Worker secret during the login repair.

The legacy login response inherited `Referrer-Policy: no-referrer`. Chromium sent `Origin: null` on the native form POST, so the exact-origin check returned HTTP 403. The hosted form sets `Referrer-Policy: same-origin`. A present `Origin` must match the hosted origin exactly. A missing `Origin` requires an exact same-origin `Referer` and the same one-use login challenge. Authenticated writes still require the exact origin and the active session’s CSRF token.

Migration `0015_login_challenges.sql` adds expiring challenge digests. The login page issues a random form challenge and a separate `__Host-admin_login` cookie. The server consumes the bound challenge before checking credentials. A successful login generates a new session and clears the pre-login cookie. Ordinary top-level dashboard navigation can come from an external link and still requires authentication. An expired browser session redirects to the sign-in form.

Before deploying this Worker, export and verify a private backup of the existing production D1 database. Apply the additive migration against the hosted config, then deploy the verified commit to the existing `portfolio-admin` Worker while preserving its variables and secrets. If a rollback is needed, restore the previous Worker version and leave the additive table in place. Review [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/) and [Worker rollback behavior](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/) before operating on production.

Run `node --test tests/admin-login-origin.test.mjs tests/admin-hosted.test.mjs` for focused coverage. The existing `scripts/admin-responsive-qa.mjs` checks the historical failure and the repaired flow in desktop and mobile Chromium using a loopback server and fixture credentials. Production owner sign-in must be confirmed separately.

## Hosted owner account settings

Migration `0016_owner_account.sql` adds the single owner account, a per-source authentication quota and a trigger that revokes the owner’s sessions when the credential version changes. It leaves the owner identifier and all draft keys in place. The production database predates Wrangler’s migration ledger. For existing production, verify a private export and apply only the reviewed SQL files missing from its schema before pushing a Worker that requires them. Use `d1 migrations apply` on fresh local databases.

Sign in with the existing credentials, open **Account settings**, and use **Initialize account** with the current password. Initialization is available only within an authenticated owner session and can be completed once. Until initialization the Worker accepts the existing secret-backed credentials. After initialization the D1 record is authoritative, even when the old secret is still configured. When rolling back after initialization, deploy a version that supports the stored verifier format.

Apply `0019_owner_password_algorithm.sql` before releasing scrypt support. Newly managed credentials use a fresh 16-byte salt and native scrypt with N=16,384, r=8, p=5. The algorithm column identifies the format and its parameters. The existing `iterations` column describes PBKDF2 records only. Hosted Workers limit native PBKDF2 to 100,000 iterations, so historical managed records at 600,000 require the private password upgrade below. [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) [Cloudflare Workerd PBKDF2 limit](https://github.com/cloudflare/workerd/issues/1346)

Changing the username or password, revoking another session, or signing out everywhere requires the current password and an authenticated CSRF token. Usernames are normalized to lowercase. Password changes require a matching confirmation and at least 15 characters. Session IDs are random, stored as digests, and expire after one hour. The account settings list exposes only derived session references and expiry times. Account management and sign-in have separate per-source limits.

### Private owner recovery before initialization

If the hosted login rejects the only known legacy credential and the account is uninitialized, use the Windows recovery dialog from an authenticated Cloudflare operator session with D1 write access and Node.js installed. Run `powershell.exe -NoProfile -STA -ExecutionPolicy RemoteSigned -File scripts/recover-admin-owner.ps1 -AccountId YOUR_CLOUDFLARE_ACCOUNT_ID` from the repository root. Choose the username and password in the dialog. The tool derives a salted scrypt verifier locally and sends it as a bound D1 API parameter. The tool uses `CLOUDFLARE_API_TOKEN` when supplied through the environment, or the existing Windows Cloudflare CLI login.

For an owner already initialized with the 600,000-iteration PBKDF2 format, add `-Upgrade` to that command. Enter the current password in the masked dialog. Local Node.js verifies the original record and derives the replacement. The password stays on the computer. The conditional update preserves the username and owner ID and checks the original credential version and the absence of active owner sessions.

The enrollment statement can insert only the stable owner ID. It refuses to run when an owner row or active owner session exists. Enrollment switches sign-in to the managed D1 credential and preserves saved drafts and the legacy Worker secret. Sign in to the hosted dashboard with the chosen credentials and open **Account settings** to confirm the initialized username. The signed-in initialization form is for owners who can still authenticate through the legacy credential.

## Recovery email and owner Google sign-in

Apply `0017_recovery.sql` before releasing this code. Recovery and Google sign-in are independently disabled until their configuration is present. Password sign-in continues to use the existing owner account.

- **Recovery email.** Bind an existing, verified email transport service as `RECOVERY_MAILER`. Its Worker service endpoint `POST https://recovery-mailer.internal/send` accepts JSON with `to`, `subject` and `text` and returns 2xx only after accepting a message for delivery. Keep provider credentials in the transport’s protected secrets. Sign in and use **Account settings → Recovery email** to verify an address. Then confirm delivery of a reset email to the verified address. The code is locally tested with a mock transport. Production delivery requires configuration and verification.
- **Google sign-in.** Use an OAuth web client in a Google project you control. Add `https://portfolio-admin.musstafashah.workers.dev/auth/google/callback` as an authorized redirect URI. If the consent screen is in testing, add the owner as a test user. Provision `ADMIN_GOOGLE_CLIENT_ID` and `ADMIN_GOOGLE_CLIENT_SECRET` for the Worker and set `ADMIN_GOOGLE_OWNER_SUB` to the stable `sub` from a Google ID token verified independently for the owner. An email address is insufficient. Initialize the D1 owner account before enabling Google sign-in. Confirm the owner can sign in and a different Google account is rejected. See [Google’s OpenID Connect setup](https://developers.google.com/identity/openid-connect/openid-connect).

Recovery links expire after 30 minutes for address verification or 15 minutes for password reset. D1 stores their digests. Redeeming a link updates the account and invalidates outstanding recovery links and sessions in the same database operation. A successful address change notifies the previously verified address when delivery is available. Google sign-in uses authorization code flow with PKCE, a five-minute browser-bound state, nonce validation and Google’s signing keys. The verified Google subject must match the independently configured owner subject.

## Hosted publishing and rollback

Apply `0018_hosted_publications.sql` before releasing the publishing routes. Use an existing GitHub App installation credential or a fine-grained token scoped to **mustafa-shah-tech/Portfolio** with Contents and Pull requests read/write and Actions read. Store it as the Worker secret `GITHUB_PUBLISH_TOKEN`. Enable hosted publishing with `ADMIN_PUBLISHING=enabled` only after verifying the credential scope. Publishing stays disabled when either value is absent. See [GitHub’s pull request permissions](https://docs.github.com/en/rest/pulls/pulls#create-a-pull-request).

Save a CV draft, open **Reviewed publishing**, and inspect the exact changes. Approval creates a named branch and a pull request targeting `main`. The only writable path is `src/data/profile.ts`, and only the two approved CV narrative fields may change. Review and merge the pull request in GitHub after CI passes. The dashboard reports the pull request, commit workflow and live CV checks for both public hosts. It records deployment verification only after the merge commit’s deployment workflow succeeds and both hosts show the reviewed text.

Approval expires after five minutes and is tied to the saved draft revision and repository state. A stale review is rejected. A failed or unconfirmed request keeps the draft and stores the attempt. Check **Deployment records** before retrying an uncertain request. A rollback also requires an explicit review and opens a new pull request. The current main-branch file must still match the previously published content. Other editors retain their D1 draft workflows.

## Production release and audit

The hosted Worker’s **Security audit** page requires an active owner session. It records fixed action names, outcome codes and timestamps for processed sign-ins, account and credential changes, recovery, session changes, draft mutations, publishing and verified deployment outcomes. It retains the latest 500 events and displays the latest 100. Request bodies, credentials, login tokens, OAuth codes and recipient addresses are excluded. An audit write failure is reported in `X-Admin-Audit` without retrying the completed operation.

For an existing hosted database, confirm the target binding and export D1 to a private directory outside the repository before applying schema changes. Restore the export to isolated SQLite and run `PRAGMA integrity_check`. Compare the exported schema to the migration files and apply the missing additive SQL in release order. The existing hosted database was initialized without a Wrangler migration ledger, so applying every migration to that database would conflict with its existing tables. The hosted Worker requires the audit schema (`0014_audit.sql`), login challenges, owner account, recovery and hosted-publication schema before this release is built or pushed to a watched branch.

Verify GitHub Actions and use `wrangler deploy --config admin-auth/wrangler.hosted.jsonc --dry-run` to check the bundle. Deploy the verified commit with `--keep-vars`, `--tag` and `--message` so the version can be traced back to the source. Check the hosted sign-in page, signed-out access to private routes, and the public hosts. Confirm the existing owner credentials through a browser without placing them in source, logs or handoff notes. Initialization derives the password record before writing it, so a failed derivation leaves the legacy login usable.

For a code-only rollback, select a known Worker version that supports the deployed account schema. Keep additive D1 tables in place. For a data incident, inspect the verified private export or the D1 Time Travel bookmark in a separate recovery environment before restoring production data. D1 data requires a separate restore from the Worker version.

## Local admin authentication (Task 73)

Isolated from the public Astro build and existing Wrangler config. Never deploy this worker or expose the loopback port through a tunnel. No R2 or remote D1.

From this directory, use an installed Wrangler CLI: `wrangler d1 migrations apply portfolio-admin-local --local --config wrangler.jsonc`, then `wrangler dev --local --config wrangler.jsonc`. Copy .dev.vars.example to .dev.vars and supply an existing Google OAuth web client with exact redirect http://127.0.0.1:8787/auth/callback and the owner's independently verified Google subject (not an email). Do not commit credentials. The owner must already have a configured client; no remote resources are provisioned here.

Open http://127.0.0.1:8787/auth/login. The callback exchanges the code server-side using PKCE and one-use D1 state, obtains identity from Google's authenticated UserInfo endpoint, and admits only the configured subject with verified email. Tokens are never returned to the browser. Session cookies are HttpOnly and SameSite=Lax, with hashed identifiers in D1 and one-hour expiry. HTTP cookies deliberately lack Secure for loopback compatibility; this is not production-ready. HTTPS and Secure cookies are mandatory before any hosted deployment. No admin editing or publishing routes are enabled.

Run dedicated tests with `node --test tests/admin-auth.test.mjs` from the repository root. Live Google sign-in requires owner credentials and is not exercised by mocked tests.

## Session and authorization (Task 74)

GET /auth/session returns a session-bound X-CSRF-Token header only to authenticated owners. Send that header and the exact local Origin on POST /auth/logout or POST /auth/rotate. Rotation atomically replaces the hashed session identifier, invalidates the old cookie and CSRF token, and never extends the original one-hour expiry. Reauthentication revokes the prior browser session. No CORS is enabled; cross-site login initiation and mutation requests are rejected when Fetch Metadata is present. The local HTTP-only cookie limitation remains intentional; do not deploy or tunnel this service. CI pins Wrangler 4.173.1 and rejects compatibility-date fallback. No changes to public hosting.

## Task 75 overview

Before starting Wrangler, run `node admin-auth/generate-counts.mjs` from the repository root (Node 24). After login, navigate to http://127.0.0.1:8787/admin for the authenticated read-only overview or /api/overview for JSON. Counts use the existing local TypeScript records and Markdown files; regenerate after article changes. Without generation, article count is unavailable, not zero. Deployment cards query public GitHub workflow records with no credentials; failures or rate limits show unavailable. Cloudflare deployment status is not inferred from QA. The original standalone admin-preview remains an unauthenticated design fixture, not an admin service.

## Task 76 project drafts

Apply local migrations before startup. Sign in and open /admin/projects via the overview link. Select an existing curated project, edit JSON fields, validate a read-only preview and save an isolated D1 draft. Slug, repository identity, source visibility, contribution commit and demo type are immutable. Draft revisions prevent stale overwrites; only HTTPS links are accepted. No public source writes, new project creation, deletion or publishing are enabled. The preview is structured JSON, not a rendered public case study. Run `node --test tests/admin-projects.test.mjs` for regression checks.

## Task 77 blog drafts

Run `node admin-auth/generate-blog.mjs` after changing published Markdown, then apply local D1 migrations. Sign in and open /admin/blog. Edit existing articles with constrained YAML frontmatter (plain/quoted scalars, flow-list tags and optional project mapping); unsupported YAML is rejected. Preview escapes raw HTML and displays headings and text blocks in a sandboxed iframe; it is not a full Astro Markdown renderer. Save creates a local owner-scoped revision-controlled draft only. No article publishing, deletion or creation enabled. CI checks the generated source snapshot against the existing files.

## Task 78 profile drafts

Apply local migrations and sign in. Open /admin/profile to edit approved biography text, CV summary and development note. Identity comes from shared site/profile data and is read-only. Draft validation enforces allowed fields, plain text and size limits; it cannot establish factual accuracy. Existing About text is captured as a baseline and checked against its source in tests. Preview uses escaped HTML in a sandboxed iframe; drafts are owner scoped and revision controlled. Public pages, CV and identity records are unchanged; publishing and contact/education changes remain separate tasks.

## Task 79 skills drafts

Apply local migrations and open /admin/skills after sign-in. Edit existing categories and skill entries as JSON, including descriptions, search terms and project slugs. Category IDs/icons are fixed; project references must exist in the curated catalog. Core skills retain the existing alias vocabulary. Preview is escaped HTML in a sandboxed iframe; save stores a local revision-controlled owner-scoped draft only. Public skill data and projects are unchanged. Run `node --test tests/admin-skills.test.mjs`.

## Task 80 education and experience drafts

Apply local migrations and open /admin/history after sign-in. The five existing records retain their approved titles, statuses and approximate durations. Exact dates are initially null; owner-confirmed proposals may add known dates and notes. Validation rejects invalid/future dates, reversed chronology, unknown records and changes to approved facts. Confirmation is an owner attestation, not independent evidence. Drafts use local D1, revision checks and escaped sandboxed previews. No public source changes or publication. Run `node --test tests/admin-history.test.mjs`.

## Task 81 certificate proposals

Apply local migrations and open /admin/certificates after sign-in. The editor starts with an empty proposal list; existing published certificates are preserved separately. Each proposal requires a real title, issuer, optional known issue date (null if unknown), HTTPS issuer evidence URL, evidence note and explicit owner approval. URL validation checks format only, never fetches evidence or establishes authenticity. Review issuer evidence manually and remove private identifiers before entering it. Preview is escaped text in a sandboxed iframe; drafts are owner scoped and revision controlled. No uploads, public source changes or publication. Run `node --test tests/admin-certificates.test.mjs`.

## Task 82 contact and social drafts

Apply local migrations and open /admin/contact after sign-in. Edit the nine existing contact channels and boolean visible flags. Platform-specific HTTPS profile URLs are validated without network requests. Hidden values are excluded from the proposed public preview, not deleted from the current website, CV, metadata or repository history. Drafts are owner scoped, revision controlled and previewed in a sandboxed iframe. No publication; actual removal of public contact data requires a future reviewed publishing workflow. Run `node --test tests/admin-contact.test.mjs`.

## Task 83 CV drafts

Apply local migrations and sign in. Open /admin/cv; edit only summary and developmentNote. Save then download cv-draft.json through the authenticated export. With the existing ReportLab and pypdf dependencies installed, run `python scripts/preview-cv-draft.py /path/to/cv-draft.json` locally. It reuses the existing generator, verifies one/two pages and the exact approved links, and prints a private temporary directory containing both PDFs. Open them locally for visual review. The Worker cannot execute Python; this is an explicit local handoff. No automatic publishing or public PDF overwrite. Review factual claims before publishing. Remove the temporary files when finished.

## Task 84 local media

Apply local migrations; sign in and open /admin/media. Accepts metadata-free noninterlaced 8-bit PNGs only (256 KiB, 2048px per axis, 1 megapixel, 20 files per owner). Checks chunk CRCs, dimensions, bounded decompression and scanline filters; rejects ancillary metadata and trailing data. Stores bytes in isolated local D1 with generated IDs, not paths. Downloads are authenticated attachments. No public writes, R2, remote storage, JPEG/PDF upload or publishing. Existing media and CV files remain untouched. Run `node --test tests/admin-media.test.mjs`.

## Task 85 SEO drafts

Open /admin/seo after local migrations and sign-in. Edit homepage title and description; canonical URL is fixed to shared configuration. JSON-LD page node is derived, not arbitrary editable markup. Drafts remain local, with no change to public metadata or ranking guarantees. Run `node --test tests/admin-seo.test.mjs`.

## Task 86 analytics

Open /admin/analytics after sign-in. The fixed public GitHub endpoint reports actual repository stars, forks and subscribers if available. No credentials are sent. These are not visits or search rankings. Website traffic and search reports remain unavailable until a real data source is connected. No new tracking, cookies or visitor identifiers are collected. Future visitor analytics require privacy/consent review and owner approval. Run `node --test tests/admin-analytics.test.mjs`.

## Task 87 draft isolation

Local drafts remain in owner-scoped D1 and are never read by Astro. Public build checks reject private artifact names, secret identifiers, synthetic draft markers and symlinks. CI builds both hosts with synthetic private local files present. This is defense in depth, not a guarantee against arbitrary manually copied private text. Never copy local exports into public/ or commit them. Run `node scripts/assert-public-isolation.mjs dist` after building.

## Task 88 reviewed GitHub publishing

Local-only. Apply migrations, sign in, save a CV narrative draft and open `/admin/publish`. Publishing is disabled unless `GITHUB_PUBLISH_TOKEN` is set in the ignored local `.dev.vars`. Use a fine-grained, expiring GitHub credential restricted to this repository with Contents read/write only; never place credentials in browser storage, source control or public builds. No token or remote service is provisioned by this feature.

Review changed lines and full before/after source; confirm accuracy and local PDF previews before approving. The only editable target is `src/data/profile.ts`, specifically two CV narrative literals. The five-minute review is single-use and bound to the saved draft revision. The GitHub contents SHA prevents stale writes. Direct main commits only; existing CI runs afterward. The rollback review restores the most recent recorded file state only if the current file exactly matches the recorded publication. Approve rollback separately; it creates a new commit, never rewrites history. If GitHub reports an uncertain result, inspect the repository before retrying. Update the local checkout after publication. Other draft modules remain local. Published PDF regeneration and owner acceptance are separate steps. Run `node --test tests/admin-publish.test.mjs`; CI uses simulated GitHub responses, not live publishing credentials.

## Task 89 deployment and QA records

Sign in locally and open `/admin/deployments` (or read `/api/deployments`). The read-only dashboard requests the latest main-branch run of each of the four existing GitHub workflows: build/deploy, browser QA, local admin authentication QA and production QA. It shows run status, conclusion, commit SHA, creation/update times, individual job status, start/completion times, failed step names and links to the original records. Refresh the page to retrieve a fresh snapshot. Requests use fixed public GitHub endpoints, no credentials, no redirects, and bounded timeouts. Malformed, missing, rate-limited or incomplete records are labeled unavailable; a queued, skipped or failed attempt is not proof of deployment success. Runs may refer to different commits. Direct Cloudflare deployment status remains unavailable; production QA is a distinct live-host test record. No logs, secrets, mutations or new remote services are requested. Run `node --test tests/admin-deployments.test.mjs` for deterministic fixture and authorization tests. CI also checks unauthenticated local runtime access.

## Task 90 Git content recovery

From the repository root, run `node scripts/content-backup.mjs backup HEAD` (or supply a historical commit). Keep the returned private temporary-directory path; copy it to a secure location outside the repository if long-term retention is needed. Backups contain six allowlisted tracked data files only, not credentials, sessions, D1 drafts, media, blog Markdown or generated PDFs. Git history must remain available for integrity validation. Do not place backup files in a public build or commit them.

Run `node scripts/content-backup.mjs review /path/to/content.json` to inspect before/after SHA-256 values and obtain the approval digest. Inspect the actual historical content with Git before approving. Run `node scripts/content-backup.mjs restore /path/to/content.json APPROVAL_DIGEST` from a clean working tree. Restoration creates a private pre-restore backup, stages changes before writing, and attempts to roll back already applied files on failure. Multi-file restoration is not atomic across process crashes or concurrent external edits; stop other editors first. If recovery fails, use the reported pre-restore backup and Git history for manual recovery. Review the resulting `git diff`, run tests and regenerate affected assets before any separately approved commit/push. No remote D1 access or automatic publication. Run `node --test tests/content-backup.test.mjs` for disposable-repository tests.

## Task 91 — Local security audit

Apply the existing local migrations with the local Wrangler configuration before starting the admin. `ADMIN_AUDIT=enabled` is set in the local configuration. The owner-only `/admin/audit` dashboard and `/api/audit` expose at most 100 recent events. At most 500 audit records per owner are retained. Fixed event categories, HTTP status, timestamp and owner identifier are stored; request bodies, URLs, tokens and passwords are excluded. Authenticated same-origin CSRF-valid mutations are limited to 60 per fixed minute per owner. This is not a distributed denial-of-service defense or an immutable forensic log. Audit writes occur after route completion; if recording fails the response reports `X-Admin-Audit: unavailable`, and completed edits are not rolled back. Failed unauthenticated requests and unsuccessful OAuth callbacks are not comprehensively audited. Hosted mode intentionally does not enable this feature or require the audit schema; its existing login limit remains unchanged. No remote migration is applied by this task. Run `node --test tests/admin-audit.test.mjs` after generating counts and blog source.

## Task 92 — Responsive admin

The existing server-rendered admin pages share responsive CSS from `responsive.mjs`. HTML responses retain their existing CSP and authentication requirements. The shared rules provide narrow-screen wrapping, bounded form controls, 44px minimum button heights, responsive media and visible keyboard focus. No new controls, frontend packages or remote resources are introduced.

The dedicated browser script `scripts/admin-responsive-qa.mjs` uses a loopback HTTP adapter, disposable in-memory SQLite database, fixture owner session and the actual Worker routes. It checks 15 authenticated pages at widths 320, 390, 768 and 1440 pixels for successful navigation, visible main content, horizontal overflow and minimum enabled button heights. The Browser QA workflow generates the existing source fixtures and executes this script with its already installed Playwright Chromium. The script can also be run locally with Node 24, generated content counts/blog source and an installed Playwright browser; set PLAYWRIGHT_MODULE to the installed Playwright module path if necessary. Port 8787 must be free. This is browser layout regression coverage, not physical-device acceptance or a replacement for security and functional testing. Hosted deployment acceptance remains separate.

## Task 93 — Admin accessibility and themes

Existing server-rendered admin controls follow the operating system's light/dark preference through shared CSS, with no extra theme toggle or JavaScript dependency. The stylesheet provides explicit text, field, link and focus colors, underlined links, visible 3px keyboard focus indicators, forced-colors system outlines and borders, and reduced-motion styling. Preview iframe content retains its existing presentation. The dedicated browser harness checks the 15 authenticated admin routes in both system color schemes at 390px, body and enabled control/link text contrast (at least 4.5:1), keyboard focus, reduced-motion styles and horizontal overflow; it also checks keyboard focus in forced-colors mode on the project editor. These targeted checks are not a comprehensive WCAG conformance audit, screen-reader acceptance or physical-device verification. Hosted admin acceptance remains separate.
