# Portfolio Admin V2

## Phase 01 baseline

The December 21, 2026 baseline is [`d14a88a`](https://github.com/mustafa-shah-tech/Portfolio/commit/d14a88a310e83c5ee0d44386c6112cb05e09ed72). Cloudflare served admin version `53412b3d-b6ad-4e3f-8701-6c6a63e8f15a` at 100%. The live sign-in page and both public homes returned HTTP 200, and signed-out Account Settings API returned 401 with `Cache-Control: no-store`. The owner confirmed the live dashboard and initialized Account Settings. Both public homes reported the established GitHub Pages canonical.

The baseline suite passed 141 tests. Astro type checking reported zero errors and five existing hints. [Baseline CI](https://github.com/mustafa-shah-tech/Portfolio/actions?query=sha%3Ad14a88a310e83c5ee0d44386c6112cb05e09ed72) and both public builds passed. Production SQL was exported outside the repository and restored in memory. Integrity and foreign-key checks passed and all 23 application tables matched the local migration columns through 0019. The backup contains private data and should stay in the owner's local backup directory.

## Architecture and module inventory

Keep server-rendered pages in the existing Worker with shared markup, locally served CSS and small scripts for interactive controls. Add reusable components as screens use them. Keep the public Astro build on its existing paths and canonical URLs. Keep existing route protections, request shapes, editor scripts and preview sanitization during the UI migration.

| Module | Baseline |
| --- | --- |
| Authentication and account | Live owner sign-in, scrypt, session and initialized account confirmed. Legacy Worker secret present. Optional Google sign-in and email recovery require configuration. |
| Projects and blog | Existing curated entries, private revisions and validated previews. New entries, archive and general publication still need implementation. |
| Profile, skills, history, certificates, contact, CV and SEO | Module-specific validation, private drafts and previews. Several editors take structured text. Published targets are mostly read-only from admin. |
| Media | Private PNG uploads with signature, dimension and size validation. Current limit is 20 assets at 256 KiB each. Public asset publication needs review support. |
| Publishing | Hosted two-field CV proposal, GitHub PR, state and rollback tested with fixtures. GitHub publishing credential absent on the Worker. A real publication requires owner approval. |
| Deployment and analytics | GitHub workflow and public repository reads with unavailable states. Independent live Cloudflare deployment feed and website/search analytics require integration. |
| Security audit | Owner-only activity with fixed event categories and bounded retention. Search and date controls still need work. |

Cloudflare Workers Free has a 10 ms CPU allowance and 50 subrequests per invocation. D1 stores drafts and small private media. Use bounded reads, defer external calls from the dashboard and keep published assets within the existing static site path. [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) [D1 export](https://developers.cloudflare.com/d1/best-practices/import-export-data/)

### Backup and migration

Use Wrangler with `admin-auth/wrangler.hosted.jsonc` and the existing authorized Cloudflare account. Export `portfolio-admin` with `d1 export --remote` to an access-controlled directory outside the repository. Run `node scripts/verify-admin-backup.mjs <private-export-path>` from the repository root. For a pending migration, verify against the deployed migration set first, then rehearse the new SQL against a separate local copy. Apply only verified missing migrations in production before the dependent Worker release. Worker rollback affects code independently of D1, so retain releases that understand the stored verifier and active schema.

## Implementation tracker

| Phase | Status | Checkpoint |
| --- | --- | --- |
| 01 Architecture, backups and baseline | Verified in production | Owner sign-in, public hosts, private backup restoration and schema comparison verified. |
| 02 Design system | Verified with local or browser fixtures | Shared typography, contrast, controls, surfaces, dialogs, sign-in styling and persistent theme settings. A standalone component catalog remains outside current coverage. |
| 03 Shell and navigation | Verified with local or browser fixtures | Desktop sidebar, mobile drawer, appearance, notifications and authenticated destination and project/article title search. Chromium covered 320–1920 px. Production owner acceptance pending. |
| 04 Dashboard | Verified with local or browser fixtures | Curated counts, D1 draft and CV publication counts, recent changes, security activity, working quick actions and lazy-loaded integration states. |
| 05 Projects | Verified with local or browser fixtures | Private creation, form editing, preview, duplicate, archive, restore and confirmed removal of unpublished entries. Table and card views, filters and display order. New and existing project publication passed a public build fixture. Reviewed slug redirects remain. |
| 06 Articles | Verified with local or browser fixtures | Private creation and editing, Markdown preview and toolbar, word count, heading navigation, archive/restore and revision restoration. Reviewed publication passed a public build fixture. Unpublishing and scheduling remain. |
| 07 Profile and professional data | Verified with local or browser fixtures | Structured biography, skill, experience, education and certificate draft editors using existing validators. Editable identity, richer professional fields and publish adapters remain. |
| 08 CV and contact | Verified with local or browser fixtures | Structured narrative and contact editing, channel order and visibility preview, shared CV sections and private print/PDF view. Full CV section selection and reviewed contact publishing remain. |
| 09 Media | Verified with local or browser fixtures | Private grid and list, image metadata, usage counts and reference-checked removal. Replacement uploads use a new asset ID. Production migration 0021 preserved existing assets. Explicitly selected small PNGs passed a public build fixture. |
| 10 SEO | Verified with local or browser fixtures | Page-level title, description, social image and indexing drafts, search and social previews, and bounded live checks on approved portfolio URLs. Canonicals stay fixed. Publication and Search Console configuration remain. |
| 11 Universal publishing | Requires configuration | Fixture coverage for multi-draft project, article, About, skills, certificates, SEO, confirmed professional history, website contact and explicitly approved small PNG pull requests. CV keeps the existing two-field flow. Unpublishing and publication of additional CV fields remain. Live publication requires the repository-scoped secret and explicit owner approval. |
| 12 Live deployments | Requires configuration | Public HTTP, canonical and release checks, GitHub workflow details and cached deployment status verified with fixtures. Direct Worker deployment details require a read-only Cloudflare token. |
| 13 Analytics | Requires configuration | GitHub repository and language metrics, date comparison, accessible tables and traffic CSV. Cloudflare Web Analytics uses a configured site and read-only token. Search Console and additional traffic dimensions remain. |
| 14 Account and security | Verified with local or browser fixtures | Existing production account was accepted before V2. The updated responsive UI and audit filters, pagination and export passed browser fixtures. Live email recovery and owner OAuth require configuration. |
| 15 Performance, accessibility and testing | Verified with local or browser fixtures | Seven-width Chromium coverage, theme/contrast and keyboard checks, expanded private endpoint and mutation regressions, Astro checks, public isolation builds and runtime dependency audit. Formal WCAG conformance remains unverified. |
| 16 Release acceptance | Requires configuration | Verify the active Worker and signed-out smoke checks, then obtain owner browser acceptance and a real reversible publication. No paid resources have been provisioned. |

## Release evidence

| Phase | Release | Checks |
| --- | --- | --- |
| 01 | [`2b064db`](https://github.com/mustafa-shah-tech/Portfolio/commit/2b064db30426491adaa10bfb0cb89c8ea59647ae) | Private export restored, 23 tables checked, both public builds and all push workflows passed. |
| 02 | [`ada4a57`](https://github.com/mustafa-shah-tech/Portfolio/commit/ada4a5722ec1f9e35e109d217713fc570ffc79d1) | 25 focused auth tests, Chromium theme and contrast checks and all push workflows passed. |
| 03 | [`f7ccb4d`](https://github.com/mustafa-shah-tech/Portfolio/commit/f7ccb4debb06fc6bafbb601e57545b3202602e12) | Private search, sidebar, drawer and persistent theme tests passed locally. All push workflows passed. |
| 04 | [`f14db50`](https://github.com/mustafa-shah-tech/Portfolio/commit/f14db5004e4785f0691961f3671d9637ee89336f) | 144 tests passed, plus all push workflows and [live smoke](https://github.com/mustafa-shah-tech/Portfolio/actions/runs/50870320833). |
| 05 | [`7d195e5`](https://github.com/mustafa-shah-tech/Portfolio/commit/7d195e54f4659cf81e8430e85534f94f7676c6bd) | 145 tests passed. Chromium created, previewed and reloaded a private draft. All push workflows passed. |
| 06 | [`4b90527`](https://github.com/mustafa-shah-tech/Portfolio/commit/4b90527209a8ecfd6a5f8c270510ef9d120080a8) | 146 tests and Chromium article creation, preview, reload and revision checks passed. Production migration 0020 followed private export verification and preserved the draft count and initialized owner. |
| 07 | [`3aef633`](https://github.com/mustafa-shah-tech/Portfolio/commit/3aef633c944baa0a407d780d8b80c6d0f987ceec) | 19 focused tests passed. Chromium saved and reloaded the profile fixture and exercised the skills, history and certificate controls. |
| 08 | [`e46760b`](https://github.com/mustafa-shah-tech/Portfolio/commit/e46760bb8add7f2fa6a075699c9aa1835c7f94c3) | 12 focused tests passed. Chromium verified the CV print view and contact visibility controls. |
| 09 | [`c453536`](https://github.com/mustafa-shah-tech/Portfolio/commit/c4535367c2bf162d467c6abfad62c729421c850c) | 148 tests passed. Chromium uploaded an image, saved metadata, reloaded and removed the unused fixture. All push workflows passed. |
| 10 | [`00afe5b`](https://github.com/mustafa-shah-tech/Portfolio/commit/00afe5bd2162cb7d7e5cca4e32a533b6ea588ecb) | 150 tests passed. Chromium saved and reloaded metadata and verified the unavailable state. Migration 0022 preserved old SEO drafts and the initialized owner. All push workflows passed. |
| 11 | [`f2185d6`](https://github.com/mustafa-shah-tech/Portfolio/commit/f2185d6cdef5918209574c7d9bee3596a357fa75) | 151 tests and both public isolation builds passed. Production schema 0023 was verified. Multi-draft review, approval, rollback and live marker verification used fixtures. |
| 12 | [`fd4c6f6`](https://github.com/mustafa-shah-tech/Portfolio/commit/fd4c6f695d8097c03f921df99abab7a023564b39) | Nine focused deployment and security tests passed. Both public production hosts returned HTTP 200 and served the same release marker. |
| 13 | [`18c9541`](https://github.com/mustafa-shah-tech/Portfolio/commit/18c9541c0ff69b6dfa94270abfed224109601c29) | 153 tests passed. Analytics fixtures exercised two UTC periods, separate visits and page views, unconfigured data and repeat request caching. |
| 14 | [`321c2f5`](https://github.com/mustafa-shah-tech/Portfolio/commit/321c2f5886962c0787f6bb9d67f3e9ede5544d59) | 153 tests passed. Chromium exercised the account UI, audit filters and private CSV download. |
| 15–16 | [`30170e3`](https://github.com/mustafa-shah-tech/Portfolio/commit/30170e3076ffce54b5902adcaa458a560eb05b85) | 153 tests and [all five workflows](https://github.com/mustafa-shah-tech/Portfolio/actions?query=sha%3A30170e3076ffce54b5902adcaa458a560eb05b85) passed. Chromium covered 16 private pages across 320, 360, 390, 768, 1024, 1440 and 1920 px. An isolated manifest built for both hosts and exercised new routes, existing slugs, RSS, escaped Markdown, released PNG bytes, contact filtering, professional notes and SEO. |

The tagged Worker release `6cd5149b-ea71-439f-b561-74ced43ddfc7` served 100% of traffic after deployment. Production contained all four V2 migration tables and the initialized scrypt owner record. The legacy verifier binding was present. Both public homes returned HTTP 200 with matching release markers. The protected sign-in challenge was served, and 12 signed-out routes returned HTTP 401 with `no-store`. The actual repository manifest remained empty and no fixture content was published.

## Outstanding acceptance and next implementation

- Obtain the owner's live V2 sign-in and Account Settings confirmation. Then verify both navigation layouts, the three theme choices and a harmless private draft and preview.
- Continue with article unpublishing, reviewed redirects and synchronized website/PDF contact publication. Existing and new article drafts can be reviewed as sanitized editorial content, and the media adapter supports explicitly approved PNGs within its documented size limit.
- Configure the least-privilege publishing credential before requesting explicit approval for a reversible publication. The exact change, GitHub merge, deployed release and public result each need verification.
- Configure existing free monitoring, analytics, recovery email and Google accounts where the owner authorizes them. Verify live read-only reports without putting credentials into chat. Search Console requires an authorized property and integration.
