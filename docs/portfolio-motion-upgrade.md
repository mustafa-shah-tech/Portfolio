# Portfolio 2.0 motion upgrade

Baseline source: 73b6b700ac46547eeff16b56517efb0d9aa7e940.

## Task 01: source audit
- Static Astro output, declared Astro ^7.4.14; sitemap integration; GitHub Pages /Portfolio and Cloudflare / base paths.
- No GSAP, Lenis or Three.js direct dependencies in package.json.
- global.css uses native smooth scrolling, drawer transform transitions, button/nav/social transitions and reduced-motion CSS.
- SiteLayout manages theme storage/system preferences and mobile dialog focus, scroll locking, Escape, viewport changes and pagehide cleanup. Preserve these behaviors; avoid duplicate listeners on client navigation.
- Homepage portrait is static with transformed blue pseudo-element. Separate wrapper transforms for reveal, tilt and parallax to avoid conflicts.
- Existing browser QA builds both hosts, checks routes, themes and horizontal overflow at seven viewport widths, and tests drawer opening/Escape. Existing deploy workflow checks Astro, unit tests, CV generation and static build.
- No fresh runtime performance measurements collected. Capture LCP, CLS, INP where available, JS transfer and animation frame behavior before comparing the completed upgrade. Target LCP <=2.5s, CLS <=0.1, INP <=200ms; these are targets, not measured results.
- Keep native scrolling fallback; do not double-drive smooth scrolling; pause smooth scrolling while modal drawer is open. Respect reduced motion from first paint. No hiding content without JS. Prefer transform/opacity, avoid continuous idle animation and unnecessary WebGL. Clean up listeners and animation contexts on navigation. Preserve both host base paths, SEO, keyboard access and actual portrait identity.
- Audit is source-level only; no runtime code changed.

## Master checklist
- [x] 01. Audit existing animations and dependencies
- [x] 02. Configure GSAP and ScrollTrigger
- [x] 03. Integrate Lenis smooth scrolling
- [x] 04. Create reusable animation system
- [x] 05. Animated MS monogram introduction
- [x] 06. First-visit cinematic entrance
- [x] 07. Staggered name and headline reveal
- [x] 08. Animated description, buttons and social icons
- [x] 09. Remove plain portrait background
- [x] 10. Optimize transparent portrait assets
- [x] 11. Animated blue geometric backdrop
- [x] 12. Cinematic portrait emergence
- [x] 13. Smooth focus and depth reveal
- [x] 14. Interactive 3D cursor tracking
- [x] 15. Independent portrait and backdrop scroll parallax
- [x] 16. Shared portrait transition between Home and About
- [x] 17. Scroll-triggered section reveals
- [x] 18. Staggered text animations
- [x] 19. Multi-layer 3D parallax
- [x] 20. Scroll progress indicator
- [x] 21. Cinematic section transitions
- [x] 22. Interactive 3D project cards
- [x] 23. Animated project thumbnails
- [x] 24. Layered card hover effects
- [x] 25. Horizontal scrolling project showcase
- [x] 26. Smooth project-to-case-study transitions
- [x] 27. Magnetic buttons
- [x] 28. Button press and hover animations
- [x] 29. Social media icon animations
- [x] 30. Subtle interactive background
- [x] 31. Animated navigation indicator
- [x] 32. Seamless transitions between pages
- [x] 33. Animated mobile push drawer
- [x] 34. Smooth dark/light theme switching
- [x] 35. Consistent motion across remaining pages
- [x] 36. Mobile and touch animation optimization
- [x] 37. Reduced-motion and accessibility support
- [x] 38. Performance, loading speed and SEO testing
- [ ] 39. Automated and manual browser testing
- [ ] 40. Production deployment and live verification

Task 01 source audit complete. Runtime performance baseline remains an open verification item for Task 38. Next: Task 02. Update this checklist only after relevant verification; report outstanding limitations.

Task 02: GSAP 3.15.1 pinned; ScrollTrigger registration helper with reduced-motion guard. Actions run 48948258571 passed clean install, type check, tests and both builds. Dependency blobs match verified artifact exactly. Helper is not yet wired into page animations; Task 04 will integrate lifecycle. Next: Task 03.

Task 03: Lenis 1.3.30 integrated; dependency overrides css-select 7.0.0 and css-what 8.1.0 resolve four moderate findings without Astro downgrade. Run 48949043828: zero vulnerabilities, 35 tests, both builds passed. Exact artifact lockfile blob e2a971270014ba1548b601648d7c75744a1cabaa. Main CI and dedicated scrolling browser verification remain to be checked. Next: Task 04.

Main verification: tree bc63582e3f8d6a9a9e0e0b144d10e589d69887c8 contains pinned GSAP and Lenis in package.json and lockfile. Deployment run 48949730279 and dependency audit 48949729666 passed. Browser QA 48949729667 built both hosts but was cancelled during browser execution; runtime verification remains open. Tasks 01–03 retain their recorded completion; Task 04 is next. No duplicate dependency changes required.

Task 04 implementation pending verification: 0bc7d7100c75bcd4e4b8767dc03f73ea5f6d7c30 adds shared presets and scoped GSAP lifecycle; 3be11825f91fd46501b37d7ad20f10dc449d7f9d adds disposable, idempotent Lenis setup. Keep Task 04 unchecked until automated checks pass. Scoped motion consumers will be introduced in subsequent tasks; dedicated lifecycle browser tests remain open.

Task 04 verified: recursive class observer fixed in 20bbb6300ec666ec80b32d5659c323eb5d911d0d; fail-fast diagnostics and Lenis lifecycle passed run 48974423196; independent GSAP scope lifecycle and full responsive matrix passed run 48976265207; deployment 48976265163 passed. Next: Task 05.

Task 05 verified: monogram implementation 12621b94a6546983a85da2a72e6bc0f4ee419c1d; dedicated tests 3860497c86c21e2d4c649c9e3997e9b1652083f0; Browser QA 48983657483 and deployment 48983657514 passed as confirmed by Actions screenshot. Next: Task 06.

Task 06 verified: implementation 4f3f9666521ce64fe919c03cf699cdb9ce1ce70b; tests 69003752ed161be38e64d8a00249fc6d5666cde0; Browser QA #77 and deployment #123 passed as confirmed by Actions screenshot. Next: Task 07.

Task 07 verified: Browser QA #80 and deployment #126 passed, as confirmed by Actions screenshot. Next: Task 08.

Task 08 verified: implementation 629727c0be0489f78bb2c4e4705bd8eac15cee54; tests 47422e737160413388b2a20271c00c205b4f2053; both Browser QA jobs in 49065810272 and build/deploy jobs in 49065810389 passed. Next: Task 09.

Task 09 verified: original portrait preserved in public; transparent portrait integrated in 016702438a5c3e8a5c8e27f88b0dc5a8058a20cf; dedicated rendering tests 5154083a5e95b77b5279c4876c5737e2f89f4b90; Browser QA 49069841419 and deployment 49069841392 passed. Next: Task 10.

Task 10 verified: responsive 400/800/1200 WebP variants, normalized filenames, preserved masters, no-JavaScript selection tests. Commit 575ea321b603ee08c1ba42f263d639cda9c07c86: Browser QA 49109583817 and deployment 49109583804 passed.

Task 11 verified: layered CSS geometric backdrop, reduced-motion and no-JavaScript tests. Commit e0954570bce3feea1bff9c24a619d00fea507555; Browser QA 49118545943 and deployment 49118546017 passed.

Task 12 verified: cinematic portrait emergence, first-visit lifecycle, reduced motion and style cleanup. Commit 5427622336863c97796f85f18c64de1adc4e475f; Browser QA 49123207661 and deployment 49123207652 passed.

Task 13 verified: focus reveal and filter cleanup, reduced motion and first-visit behavior. Commit 39c8388975764800df94f82692f2c6373bd4327e; Browser QA 49123728880 and deployment 49123728847 passed. Performance profiling remains Task 38.

Task 14 verified: desktop cursor tilt, reset and reduced-motion cleanup. Commit ed0ecb36a4b4ddf1a4c346230516e8d51edc2d4e; Browser QA 49140771832 and deployment 49140771773 passed.

Task 15 verified: independent scroll layers and static fallbacks. Commit 322a1e4442b2509251c59c4e26bf374d645e91b4; Browser QA 49145983076 and deployment 49145983112 passed.

Task 16 verified: native bidirectional shared portrait transitions and reduced-motion fallback. Commit 2a58fd338c7a139387ef5a038d47317a8cb789f3; Browser QA 49196476670 and deployment 49196476783 passed.

Task 17 verified: homepage section reveals and static fallbacks. Commit a0f2c898dfa172e53774577af3b3b9dd54ba6da8; Browser QA 49217134457 and deployment 49217134492 passed.

Task 18 verified: staggered section text order, cleanup and reduced motion. Commit 25806e2e5a141da43098e33dc4c6cb1ed2065b87; Browser QA 49247414278 and deployment 49247414189 passed.

Task 19 verified: independent geometric depth layers and static fallbacks. Commit 8b442775d6ef989940fd32a37e442bf354535162; Browser QA 49248563646 and deployment 49248563509 passed.

Task 20 verified: global scroll progress on mobile and desktop. Commit 19772bd75c73c74d9cc489fd3125f51455b22d53; Browser QA 49250721140 and deployment 49250721130 passed.

Task 21 verified: cinematic section accents, cleanup and reduced motion. Commit a755fad119d2f28967517ff8cf8dd57f2c9e478b; Browser QA 49253228231 and deployment 49253228226 passed.

Task 22 verified: interactive project card tilt, reset and reduced-motion cleanup. Fix 6e95374e33a200667ebcf6dc239af15ba6c2af71; Browser QA 49270643437 and deployment 49270643404 passed.

Task 23 verified: thumbnail zoom, reset and static fallbacks; commit 9a3b679e1e2e70af417e2507479b83d026ad8fc1, Browser QA 49274427588 and deployment 49274427824 passed.

Task 24 verified: layered shadows, content lift, reset and static fallbacks; commit 480b80345f5c145e10b15304b2f84b469200b13b, Browser QA 49300037782 and deployment 49300037744 passed.

Task 25 verified: horizontal showcase, keyboard navigation, mobile and reduced-motion fallback and JavaScript-off native browsing; latest fix 69f4e21167f8ca5e76b89a7e5e881249209074e6. Browser QA 49303254665 and deployment 49303254608 passed.
Task 26 verified: matched project artwork transitions from homepage and directory, browser history/back, reduced-motion and JavaScript-off fallback; latest fix 69f4e21167f8ca5e76b89a7e5e881249209074e6. Browser QA 49303254665 and deployment 49303254608 passed.

Task 27 verified: bounded desktop magnetic CTA attraction, pointer reset, keyboard interaction and reduced-motion cleanup. Final verified commit 9746080c977929b564a7fba7ae83e087287c89c6, Browser QA 49322343671 and deployment 49322343609 passed on both host configurations.
Task 28 verified: hover elevation, button press scaling and accessible mobile, reduced-motion and JavaScript-disabled fallbacks. Final verified commit 9746080c977929b564a7fba7ae83e087287c89c6, Browser QA 49322343671 and deployment 49322343609 passed. Next: Task 29.

Task 29 verified: social icon hover and reset, accessible links, mobile, reduced-motion and no-JS fallbacks. Commit ea668176356357f748b222f5d89f034494b0a558; Browser QA 49323176163 and deployment 49323176000 passed. Next: Task 30.

Task 30 verified: bounded ambient pointer tracking, reduced-motion reset, touch and no-JS fallbacks, and navigation. Commit 87c1b02421933f4ba44e11bbe57ea6b31d573b7b; Browser QA 49324190856 and deployment 49324190778 passed. Next: Task 31.

Task 31 verified: navigation indicator hover, focus, current route and static fallbacks. Commit 32e7f43f6191ad90acacac2dad8797d5685463c5; Browser QA 49327706855 and deployment 49327706792 passed. Next: Task 32.

Task 32 verified: general page-to-page crossfades and browser history with native reduced-motion and JavaScript-off fallbacks; existing portrait and project artwork transitions preserved. Commit 21f95f9ad3d3afe4fcecf67411871bc3b813873b; Browser QA 49329093244 and deployment 49329093345 passed. Next: Task 33.

Task 33 verified: preserved push-aside page translation and native modal accessibility, added staggered mobile drawer links and footer entrances, tested Escape/close, focus return, route navigation, reduced motion, desktop and no-JavaScript fallbacks on both host configurations. Final fix 1b325a831e82ba5b5e28717bf06ade833ba97bd8; Browser QA 49336161622 and deployment 49336161360 passed. Next: Task 34.

Task 34 verified: interpolated palette and animated toggle, desktop/mobile switching, persistence, navigation and reduced-motion tests. Commit 8a4aaddaa4e5c52cc13bf273d2d4a8ff18c57eac; Browser QA 49342799735 and deployment 49342799638 passed. Next: Task 35.

Task 35 verified: shared interior heading reveals, scoped motion and static fallbacks; dedicated About, Skills, Projects, Contact and Khaata browser coverage. Commit c8a0f63be9836ab61516ce1e49aea74d37c82d8c; Browser QA 49355402088 and deployment 49355402027 passed. Next: Task 36.

Task 36 verified: native touch scrolling, bounded press feedback, coarse-pointer controls and reduced-motion browser coverage. Commit 6df035556e3d34c4d830fb9a43f333c915563bc6; deployment 49359219884 and Browser QA 49359219818 passed. Next: Task 37.

Task 37 verified: keyboard skip focus, forced colors and live reduced-motion browser coverage. Commit 1456edf3982dbf875dd0827f23fe304d514b31e3; deployment 49360327938 and Browser QA 49360327940 passed. Manual screen-reader testing remains outstanding. Next: Task 38.

Task 38 verified: d69b57ec94935a8caceeeaf825f8ff7c24faa047; deployment 49363600364 and Browser QA 49363600370 passed. Lighthouse mobile performance 93 GitHub / 94 Cloudflare, desktop 100 both; accessibility, best practices and SEO 100 all four audits. Robots and sitemap checks passed (27 URLs per host). Prior fix reduced mobile Projects CLS from .39518 to .10035. Local lab results only; production network and field INP remain unverified. Next: Task 39.

Task 39 automated verification: b701a9428b8ed27e4e76911e2a9d6c9bb58cdfcd; deployment 49364733393 and Browser QA 49364733368 passed. All six engine/host jobs passed, 36 configurations and 972 route checks. Manual physical-device, screen-reader and screenshot visual review remain pending; do not mark Task 39 complete until recorded. Direct production endpoint retrieval from assistant web tool was unavailable; this does not establish downtime.

Manual verification report (2026-12-14): user reports all six checks not verified: desktop dark/light themes; mobile push drawer/navigation; project demonstrations/filtering; keyboard navigation/focus; screen reader; physical mobile device. Automated evidence remains valid but does not substitute for manual verification. Tasks 39 and 40 remain unchecked.

Task 40 verified: commit 6a19357f0b87fea169a06bc0ad25303f599d2883; deployment 49366952443, Browser QA 49366952300 and Production QA 49367173589 passed. Both hosts returned HTTP 200 for robots and both sitemap files; 108 live route checks passed. Live Lighthouse performance GitHub mobile 96 desktop 100, Cloudflare mobile 93 desktop 99; accessibility, best practices and SEO 100 in all four audits. Task 39 remains unchecked: all six user manual checks unverified. Physical devices, manual screen-reader and visual inspection, and real-user INP remain unverified. Production QA run 49366980099 skipped; subsequent run passed.

Final manual acceptance report (2026-12-15): desktop dark/light themes, mobile push drawer, project demonstrations/filtering, keyboard navigation, screen-reader accessibility and physical mobile device: all not verified, as reported by the user. Task 39 remains open; Task 40 production verification remains complete. No manual acceptance is claimed.

2026-12-15 production acceptance reopened: user reports Chrome ERR_CONNECTION_RESET on Cloudflare Workers over Wi-Fi in Pakistan, while GitHub Pages opens on the same phone. Mobile data unavailable. Latest prior CI deployment 49371058603, Browser QA 49371058701 and Production QA 49371277742 passed; both hosts 54/54 live route checks. Cloudflare mobile/desktop Lighthouse performance 89/99, GitHub 95/100; other categories 100. Wrangler and Astro configuration reviewed; no obvious fault identified. Independent DNS lookup unavailable; local DNS, ISP routing/filtering and TLS failure not confirmed. No speculative configuration changes. Recommend GitHub Pages as working public link pending diagnosis. Task 39 remains open; Task 40 reopened for user-network acceptance, prior automated evidence retained.

2026-12-15: user reports Cloudflare official site, workers.dev and pages.dev reachable, portfolio hostname fails on normal Wi-Fi even with Google Private DNS, but works via Proton VPN Netherlands. Network-path issue suspected, exact cause unconfirmed. Temporarily prefer GitHub Pages canonical identity (96e27ab), update browser and production QA assertions (16e8257, ef6c61c), retain Workers mirror and document policy (4e16bb0). Task 40 remains unchecked pending CI and normal-network acceptance; Task 39 manual acceptance remains outstanding. Host-specific sitemaps retained for now.

Temporary primary hosting CI verified at 4e16bb06ffe5ee53ea9894025ea72c51bcfb6ae0: deployment 49444280016, Browser QA 49444280034, Production QA 49444281318 and 49444397115 all succeeded. Task 40 remains open for normal Wi-Fi Cloudflare connectivity; GitHub Pages is working alternative. Host-specific sitemaps remain. Task 39 remains open for manual acceptance.

2026-12-15: checklist commit 1d483e6 verified: deployment 49445002216, Browser QA 49445002304 and Production QA 49445271643 passed; earlier production run skipped. Canonical sitemap serialization, primary robots sitemap directive and dedicated primary SEO assertions committed through 2422266d106de02ce3898099a71f5ea89789a86b. Both hosts retained; mirror route testing maps canonical entries to local host. New CI verification pending; Tasks 39 and 40 remain open for manual and normal-network acceptance respectively.


## Phase 2 — Search and AI visibility (Tasks 41–70)

Added 2026-12-15. Free-first, evidence-based; GitHub Pages temporary primary, Cloudflare secondary. No fabricated credentials, backlinks, reviews, AI citations or Knowledge Panel guarantees. Execute sequentially on main: implement, add dedicated tests or documented manual acceptance criteria, verify all applicable CI and live checks, then check off. External account actions require owner access and evidence. Phase 1 Tasks 39–40 remain open; do not start implementation until outstanding Phase 1 CI passes; manual/network blockers remain separately tracked.

Baseline source audit: shared layout has canonical, Person/WebSite/Page JSON-LD, social metadata and verification tag; homepage and About provide static biography, projects and articles; README documents responsive accessibility and public repository directory. Search indexing, AI citations, external identity and manual acceptance not established by source inspection.

### Advanced SEO

- [ ] 41. Baseline search and crawl audit — inventory indexable routes, titles, descriptions and canonical URLs; test both builds and record baseline.
- [ ] 42. Metadata uniqueness — audit and correct duplicate or missing titles and descriptions; assert uniqueness across indexable routes.
- [ ] 43. Internal links and crawlability — validate internal links, redirects, broken assets and orphan pages; automated crawl.
- [ ] 44. Search Console and Bing — document free ownership verification and sitemap submission; owner confirms dashboard evidence.
- [ ] 45. Search measurement — record actual indexing and query baseline from available webmaster reports; no invented ranking data.

### GEO

- [ ] 46. Entity fact inventory — source each biography and project claim; test required fields and evidence links.
- [ ] 47. Project summaries — add concise factual problem, solution, stack and limitations; verify against public repositories.
- [ ] 48. Project structured data — use appropriate SoftwareApplication or CreativeWork types only where supported; validate JSON-LD.
- [ ] 49. Technical article evidence — add reproducible examples, references and author attribution; validate links and content.
- [ ] 50. AI search crawl audit — review crawler directives and static content extraction; record actual retrieval tests without claiming guaranteed citations.

### AIO

- [ ] 51. Shared identity data — centralize approved name, alias, role and official URLs; test consistency.
- [ ] 52. Public profile consistency — compare GitHub and owner-approved social profiles; record discrepancies and owner-confirmed edits.
- [ ] 53. Machine-readable project catalog — publish public factual project data with provenance; validate schema and exclude private data.
- [ ] 54. AI crawler policy — distinguish search retrieval from training permissions; obtain owner decision before changing training directives; test robots rules.
- [ ] 55. AI answer accuracy baseline — document repeatable queries and observed answers with dates and sources; no fabricated model inclusion.

### AEO

- [ ] 56. Biography direct answers — add visible factual answers to common identity questions; verify source and static rendering.
- [ ] 57. Project question answers — explain real project purpose, authorship and limitations; test visible content.
- [ ] 58. Semantic answer structure — improve headings, definitions and accessible navigation; test heading hierarchy.
- [ ] 59. Structured answer markup review — use only eligible accurate schema; avoid unsupported FAQ rich-result promises; validate markup.
- [ ] 60. Answer retrieval evaluation — record actual search or AI answer observations and gaps; distinguish unavailable results.

### SXO

- [ ] 61. Recruiter journey — test Home to Projects, CV and Contact flows; improve discoverability.
- [ ] 62. Project discovery — test filtering, empty states and case-study navigation on desktop and mobile.
- [ ] 63. Contact and CV usability — verify links, download response and keyboard accessibility; owner confirms contact details.
- [ ] 64. Accessibility and performance regression — automated axe and Lighthouse checks plus manual screen-reader and physical-device acceptance.
- [ ] 65. Search experience acceptance — verify both live hosts, preferred canonical destination and user journeys; record remaining network limitations.

### Personal brand and Knowledge Panel

- [ ] 66. Entity disambiguation — distinguish Mustafa Shah from namesakes using approved role, location and projects; verify factual consistency.
- [ ] 67. Official profile links — validate sameAs ownership and reciprocal links where owner can edit; no impersonation.
- [ ] 68. Independent references — identify legitimate publications, communities and project citations; no paid fake coverage or self-created notability claims.
- [ ] 69. Knowledge Panel readiness — review actual Google results and eligibility; claim only an existing eligible panel, never manufacture Wikipedia or Wikidata entries.
- [ ] 70. Final visibility report — rerun technical audits, record actual indexing and AI observations, document manual evidence and unresolved limits; finalize only verified tasks.


## Revised execution order (2026-12-15)

Owner prioritizes Phase 3 (71–95), then Phase 2 (41–70), then Phase 4 (96–105). Tasks 39–40 remain separately tracked. Phase 1 and Phase 2 checklist CI passed at 9cc4ababf9a1ee805db35db925137a15417a2b40: deployment 49446600395, Browser QA 49446600365, Production QA 49446735934. No duplicate implementation of existing functionality.

## Phase 3 — Admin Portal

- [x] 71. Architecture audit — inventory tracked files, existing content, hosting, trust boundaries and gaps; verify baseline and architecture guard tests.
- [ ] 72. Dashboard UI — accessible responsive shell with mock data explicitly labeled; no privileged controls enabled before authentication.
- [x] 73. Authentication — evaluate local GitHub-authenticated workflow versus hosted OAuth; owner approves provider; test unauthorized access.
- [x] 74. Sessions and authorization — server-side checks, CSRF protection, expiry and logout tests if hosted; local mode relies on OS and GitHub CLI identity.
- [x] 75. Overview — show actual content counts and deployment status, with unavailable states.
- [x] 76. Projects — validate edits against existing project schema and preview changes.
- [x] 77. Blog — draft Markdown, validate frontmatter and preview before publishing.
- [x] 78. Profile — edit approved biography facts and validate shared identity.
- [x] 79. Skills — manage existing skill records and project references.
- [x] 80. Education and experience — preserve approved facts and validate chronology.
- [x] 81. Certificates — require owner approval and issuer evidence.
- [x] 82. Contact and socials — validate URLs and preview public exposure.
- [x] 83. CV — reuse existing generator; verify PDF pages and links.
- [x] 84. Media — validate types, size, paths and metadata; prevent traversal.
- [x] 85. SEO — reuse canonical configuration and validate metadata and JSON-LD.
- [x] 86. Analytics — use available real metrics only; privacy and consent review.
- [x] 87. Drafts and preview — isolate unpublished changes from public builds.
- [x] 88. GitHub publishing — least privilege, review diffs, commit or PR, rollback; no browser tokens.
- [x] 89. Deployment status — display real workflow status and failures.
- [x] 90. Backups — Git history and tested restoration of content.
- [x] 91. Security and audit — record edits without secrets; test abuse cases.
- [x] 92. Responsive admin — mobile and desktop browser tests.
- [x] 93. Accessibility and themes — keyboard, contrast and reduced-motion checks.
- [x] 94. Security and functional QA — unauthorized access, injection, publishing and regression tests.
- [ ] 95. Deployment and acceptance — verify chosen admin operating mode and public hosts; owner acceptance.

## Phase 4 — Remaining portfolio improvements

- [x] 96. Project inventory — reconcile curated and automatic directory with actual repositories.
- [x] 97. Case studies — improve verified project facts and limitations.
- [x] 98. Demonstrations — reuse three existing demos; add only justified gaps and tests.
- [x] 99. CV review — verify factual content and generated downloads.
- [ ] 100. Contact verification — technical checks passed; genuine owner acceptance remains pending.
- [ ] 101. Credentials — verify existing records and issuer links.
- [ ] 102. Blog expansion — add reproducible evidence-based articles.
- [ ] 103. GitHub sync — improve existing public fetch only where gaps proven.
- [ ] 104. Final UX refinement — measured usability and regression checks.
- [ ] 105. Final quality audit — security, accessibility, performance, deployment and unresolved acceptance report.

Task 71 initial audit: complete non-truncated main tree at 9cc4aba contains no admin route, backend API, auth middleware, database or admin package. Astro static output and Wrangler assets-only configuration; existing typed data, Markdown schema, CV generator, public GitHub fetch, tests and CI are reusable. Existing docs/digital-presence.md records earlier Search Console verification; reuse in Phase 2. Proposed free-first architecture: local-only admin editor with Git-backed drafts and authenticated GitHub CLI publishing, or separate hosted backend after owner approval; no credentials in static bundles, no public write endpoints. Hosted remote admin requires separate auth/backend and owner setup. Preserve public builds. Full source security review and dedicated audit guard tests pending; Task 71 remains unchecked.


Task 71 verified at 8eab945a662955038f45bfbfbaaac5e10013501c: deployment 49447399303, Browser QA 49447399273, Production QA 49447581504 passed; both architecture tests confirmed in build logs. Roadmap Browser QA passed; earlier deployment cancelled and superseded by successful descendant. Security architecture review: public GitHub fetch modules omit credentials, reject redirects, validate owner/public visibility; Cloudflare headers configured, Pages static; no privileged backend exists. Task 72 must be isolated outside src/pages and public, with mock data only, no write controls or secrets. Future hosted auth must enforce server-side authorization, CSRF, session expiry, least privilege and no public draft exposure. This is an architecture review, not a comprehensive penetration test. Owner must select local or remote operating mode before privileged implementation.


Task 73 verified at 47c5ec64095685453ce5473bebf7b362211bda00: owner selected local Workers/D1 and Google OAuth; isolated admin-auth implementation. Local admin authentication QA 49476895371, build/deploy 49476895545, Browser QA 49476895446 and Production QA 49477070577 all passed (13 jobs). Dedicated OAuth tests 4/4 passed using mocked Google and SQLite; Wrangler local migration and real local Worker/D1 smoke checks passed (unauthorized/forged session 401, login 302 with PKCE S256 and HttpOnly SameSite=Lax cookie, malformed callback 400, foreign-origin logout 403, persisted OAuth state). Wrangler 4.50.0 fell back from requested compatibility date 2026-12-11 to 2025-11-18; isolated CI also emitted a nonfatal missing Astro base tsconfig warning. Live Google sign-in remains owner acceptance work requiring existing OAuth credentials and verified Google subject; no remote admin resources, R2 or purchases. Local HTTP only; hosted HTTPS/Secure cookies and expanded session/authorization review remain future work. No privileged editing or publishing enabled. Task 72 checklist status left unchanged because this update is scoped to Task 73.


Task 74 verified at da1045a991b6a29956b41fdaefcddc2c118e5472: local authentication QA 49479749058, build/deploy 49479749127, Browser QA 49479749032, Production QA 49479946336 passed (13 jobs). Seven dedicated security tests passed, including owner authorization, session-bound CSRF, exact origin, atomic rotation without extending expiry and reauthentication revocation. Wrangler 4.173.1 local migration and Worker smoke checks passed without compatibility fallback. Earlier skipped Production QA superseded. Live Google sign-in and hosted HTTPS/Secure cookies remain deferred; no remote admin resources or purchases.


Task 75 verified at 59b7a65b3050e68c001a6bac13256bbab224f690: local admin QA 49482414692, build/deploy 49482414682, Browser QA 49482414721 and Production QA 49482565914 passed (13 jobs). Full regression 47/47, dedicated admin 10/10; generated counts 16 projects, 5 featured, 3 articles, 0 certificates, 27 skills and 3 education records. Local Worker rejected unauthorized overview access; deployment response handling tested with mocks. Direct Cloudflare deployment feed and live Google sign-in remain unavailable/unverified; article counts require local generation. No remote admin resources or purchases.


Task 76 verified at 22f67ee39f048c9e1c8ac6f3cbac7d049296a68f: local admin QA 49484283350, build/deploy 49484283379, Browser QA 49484283490, Production QA 49484439988 passed (13 jobs). Full regression 50/50, dedicated admin 13/13. Local D1 migration 0002 passed and unauthenticated project routes returned 401. Validation, CSRF, immutable identity, isolated draft storage and revision conflicts tested with SQLite. JSON preview only; live authenticated browser editing and publishing not verified/enabled. Public records preserved; no remote resources or purchases.


Task 77 verified at 6c7e90482bdfe186c4e29036f1136849392112a2: local admin QA 49486604078, build/deploy 49486604028, Browser QA 49486604040 and Production QA 49486808731 passed (13 jobs). Full regression 53/53; dedicated admin 16/16. Existing Markdown snapshot, constrained frontmatter validation, escaped preview, owner-scoped drafts and revision conflicts passed. Local D1 migration 0003 applied; unauthorized blog routes returned 401. Full Astro preview and live authenticated browser acceptance remain deferred; no publishing, remote resources or purchases.


Task 78 verified at 5f9f6c5fae29f4ff07855c008926ccaadfe1242a: local admin QA 49490010137, build/deploy 49490010050, Browser QA 49490010536 and Production QA 49490166797 passed (13 jobs). Full regression 56/56; dedicated admin 19/19. Shared immutable identity, biography validation, escaped preview, CSRF, isolated drafts and revision conflicts passed. Local D1 migration 0004 applied; unauthorized profile routes returned 401. Factual review, live authenticated browser acceptance and publishing remain deferred; public content unchanged.


Task 79 verified at a5a0dc8865abb425ec8dca1146b581afb0c98cd5: local admin QA 49491473064, build/deploy 49491473019, Browser QA 49491473193 and Production QA 49491632191 passed (13 jobs). Full regression 59/59; dedicated admin 22/22. Skills category and project-reference validation, CSRF, preview isolation and draft revision tests passed. Local D1 migration 0005 applied and unauthorized skills routes returned 401. JSON editor and fixed category IDs/icons; publishing and live authenticated browser acceptance deferred.


Task 80 verified at 0bbfc25b8da527f42fb4602aff75e5b60b979ca7: local admin QA 49493527478, build/deploy 49493527392, Browser QA 49493527325, Production QA 49493529530 and 49493665838 passed (15 jobs). Approved facts retained; chronology, owner authorization, CSRF, isolated previews and draft revisions verified in automated tests. Live authenticated browser acceptance and factual verification remain deferred; no publication or remote resources.


Task 81 verified at ee68b43866b0a7ed5f55c371477b615d6a1b1139: local admin QA 49499398133, build/deploy 49499398179, Browser QA 49499398141 and Production QA 49499562974 passed (13 jobs). Owner approval, evidence URL syntax, date validation, escaped previews, authorization and isolated revisions verified. Issuer authenticity and live authenticated browser acceptance remain deferred; no uploads or publication.


Task 82 verified at 751ea47929acf098bde0b01454ee47075b69b8d9: local admin QA 49505098837, build/deploy 49505098695, Browser QA 49505098672 and Production QA 49505264375 passed (13 jobs). Contact schema, platform-specific HTTPS validation, hidden-value preview exclusion, authorization, CSRF and isolated revisions verified. Visibility changes are local proposals only, not removal from existing public content. Live authenticated browser acceptance and publishing remain deferred.


Task 83 verified at 0d137b0c3b4986426b6b4fd86b8901519114fd46: local admin QA 49508240747, build/deploy 49508240731, Browser QA 49508240814 and Production QA 49508408595 passed (13 jobs). Full regression 70/70, admin 33/33; isolated Python PDF exports passed exact page and link checks, invalid identity changes rejected. Local migration 0009 passed. Visual draft PDF acceptance and live authenticated browser acceptance remain deferred; existing published files preserved.


Task 84 verified at 1f5a6ede5c0157f501d2fa18cca048301c0c0b60: local QA 49510725526, build/deploy 49510725569, browser QA 49510725583, production QA 49511845291 passed. Metadata-free PNG only; local D1, no publication or remote storage; authenticated browser acceptance deferred.


Task 85 verified at da7d61913336d491e3b1d9a9cc9d464ec9be653c: local QA 49520313202, build/deploy 49520313154, Browser QA 49520313109 and Production QA 49520548387 passed (13 jobs); earlier production run skipped. Shared canonical configuration, derived JSON-LD, isolated homepage metadata drafts and authorization tests passed. No public metadata changes or ranking guarantees; live authenticated browser acceptance deferred.


Task 86 verified at ade098a09456d6c433572c83a5a8bcde7b0deac4: local QA 49526917499, build/deploy 49526917617, browser QA 49526917524 and production QA 49527145054 passed (13 jobs). Public repository metrics only, unavailable traffic/search reports explicitly labeled; no visitor tracking. Live authenticated acceptance and external webmaster data remain deferred.


Task 87 verified at a32146805c6f3f904db7959a8e6a614c03c9011a: local QA 49529999701, build/deploy 49529999546, browser QA 49529999588 and production QA 49530181568 passed (13 jobs). Both public builds passed private-artifact checks. Scanner is defense in depth; manual copying of arbitrary private text remains prohibited.


Task 88 verified at 3a249f70a56667fe3608b2305ae31f56c7ed09fa: local QA 49551561635, build/deploy 49551561732, browser QA 49551561751 and production QA 49551995429 passed (13 jobs); 80 regression tests and 43 admin tests passed. Restricted CV narrative direct commits, review, concurrency and rollback tested with simulated GitHub. Live credential/owner acceptance deferred; no actual CV publication or remote infrastructure created.


Task 89 verified at 11329cfba985827a716135d29e6ddbcc47a3ea98: local QA 49610415452, build/deploy 49610415582, browser QA 49610415671 and production QA 49610683408 passed (13 jobs). Earlier skipped production run superseded. Four GitHub workflow feeds, job and failed-step records, owner-only routes and dedicated regression coverage; direct Cloudflare deployment feed unavailable. Hosted admin acceptance remains separate.


Task 90 verified at d21185f9aac7eca546d01a496bbc3199529c0660: workflows 49826030118, 49826030077, 49826030235, 49826266739 passed (13 jobs); 53 admin tests passed including all five backup tests and injected partial rename rollback. Scope is six tracked data files, not D1 or media; multi-file writes are not crash-atomic.


## Context-aware micro-interaction refinement (owner request)
Apply these only to existing functional UI, after inspecting the relevant component. Do not introduce new functionality, fake content or controls to justify an animation. Preserve existing behavior and visual identity, keyboard/touch accessibility, reduced-motion preferences and mobile performance. Avoid duplicate listeners or animation systems. Keep security and destructive-action review intact.

- [ ] 106. Dark mode wipe — enhance the existing theme toggle; retain theme persistence and reduced-motion fallback.
- [ ] 107. Number odometer and text decode — selectively enhance existing real counters and appropriate existing headings; keep accessible text and stable layout.
- [ ] 108. Drag lift, avatar fan-out, toast stack and swipe actions — inspect existing components first; implement only where equivalent functional components already exist; document inapplicable items instead of creating them.
- [ ] 109. Checkmark draw, carousel depth and delete collapse — enhance existing success indicators, carousels and deletion flows only where present; preserve confirmation, focus and non-gesture alternatives.
- [ ] 110. Verify applicable refinements with dedicated browser coverage, reduced-motion, keyboard and mobile checks; record skipped effects and reasons. No new infrastructure or purchases.

Continue current Tasks 91–95 in order; do not mark any refinement complete until implementation and verification succeed.


Task 91 verified: implementation 7e32d162636c04204fc33efdc36a4b289bf43e81 (runs 49982497527, 49982497588, 49982497509, 49982702371) and documentation 5b8b4987bd08ce402972d3f87e609b354f91a778 (runs 49982899323, 49982899379, 49982899354, 49983013032) passed. Local owner-scoped audit, bounded retention and mutation quota; 58 tests passed. Hosted audit migration deferred; audit is not an immutable or comprehensive forensic log.


Task 92 verified at d289dc86c0874dbccd96a1f95ecaa6ed2759762a: workflows 49988166747, 49988166751, 49988166775 and 49988401192 passed (13 jobs). Both responsive configurations passed all 60 authenticated admin checks at 320, 390, 768 and 1440px; media upload overflow fixed. Local browser fixture, not hosted admin or physical-device acceptance.


Task 93 verified at 1f7ce43675077e284041c419dd436f3aa050485a: runs 49996620957, 49996621138, 49996620976, 49996855280 all passed; 60 accessibility and 120 responsive page checks. Fix commit 7dd49140b3645e9f18f0abb64acb775677584aa5 passed browser and local QA; cancelled build and skipped production superseded by final commit. Targeted checks only, not full WCAG or physical-device acceptance.


Task 94 verified at 1010e50cf989a73827ff4dd5da7cba1608eec779: local QA 50006951534, build/deploy 50006951642, browser QA 50006951475 and production QA 50007159013 and 50010091731 all passed (15 jobs). 63 admin tests passed, including all five cross-module security and functional lifecycle tests. Disposable database and mocked external services; no hosted authenticated acceptance or comprehensive penetration-test claim.

Task 95 remains open for owner acceptance; existing hosted Worker and password secret verified by read-only Cloudflare inspection. Original tasks 96–100 retained, conditional refinements renumbered 101–105.


Task 96 verified at fe29a1627d6e529e074ba5cca3cffd0eed345b62: runs 50025590087, 50025589990, 50025590131, 50025792484 passed (13 jobs); 106 tests passed, including six inventory tests, and zero type errors. Connected inventory reviewed 2026-12-17: 37 repositories (29 public, 8 private), all 16 curated names and visibility flags matched (13 public sources, 3 private sources). Public release records checked: LabTech Pro v1.0.29 with LabTech.Pro-v1.0.29.zip; Android Inspector Pro v1.1.1 with AndroidInspectorPro_v1.1.1.exe. Release mapping and privacy filtering verified; binary execution and individual external live URLs not established. Task 95 owner acceptance remains pending.


Task 97 verified: implementation/test commit 7c294c73bfa507ea80f5fdced4d9d192e66bf42c passed all four workflows and 111 tests, including five dedicated case-study tests. Documentation commit 5121ae3220183ea87231574b108df15f4f2d57dc passed runs 50056949900, 50056949855, 50056949834 and 50057136054 (13 jobs). All 16 curated projects retained; documentation and limitations updated using repository evidence. See docs/project-case-study-evidence.md. Independent runtime and owner acceptance are not implied.


Task 98 verified at 71154b8a8c3636fdedeb29e352253c2482156d2e: runs 50123680154, 50123680217, 50123680331 and 50123903948 all passed (13 jobs). Dedicated demo regression logs TASK98_PASS at 320, 390 and 1440px in both hosting configurations (18 demo/viewport/host combinations). Existing ledger bounds and decimal arithmetic, JSON precision/input bounds, repayment validation and reset flows verified. These are isolated illustrative demos; no live account, loan offer or new demo introduced.


Task 99 verified at cc62e4fcbee0201585c96c78817d246f13e09af9: runs 50130807605, 50130806978, 50130807714 and 50131059180 passed (13 jobs); 111 tests passed. Both generated CVs passed shared facts, contact annotations and 1/2-page checks. Live PDF checks passed on GitHub (31038/32764 bytes) and Cloudflare (31943/33666 bytes). Different file sizes mean byte equality and identical live text are not established; live checks verify status, MIME, PDF signature, origin and pages. No new qualifications asserted. Task 95 owner acceptance remains pending.

Roadmap numbering correction: original Tasks 101–105 retained; additional conditional motion refinements moved to 106–110. Task 95 and contact owner acceptance remain pending.


Task 100 interim verification: commit 164f4a54af02b1f65518cbc32756508f56918a19 passed 112 build tests, 64 local admin tests and all 12 dedicated ten-channel browser combinations (120 channel checks). Production QA 50203167171 passed. Browser QA 50203056258 failed only at the legacy six-social-links assertion in both responsive jobs; d61269752715d5e19392a29a49142a7119b43921 updates the expected count to eight. Final CI and genuine owner acceptance remain pending. No messages sent or external account access established.


Task 100 technical completion verified: fix d61269752715d5e19392a29a49142a7119b43921 runs 50204849559, 50204849543, 50204849594, 50205000283 passed; documentation 45063ced2143683f99f38ef17770f840b544ee9f runs 50205767412, 50205767372, 50205767397, 50205970959 passed. All 26 jobs and 120 contact-channel checks per commit passed, including WeChat and Discord direct links, legacy draft compatibility and existing social animation/no-JS regressions. Keep Task 100 unchecked solely for genuine owner acceptance; Task 95 remains pending. Continue Task 101 independently.

## Hosted admin readiness checklist

The [Portfolio Admin V2 implementation tracker](./portfolio-admin-v2.md) records the current admin baseline, release evidence and remaining CMS work.

- [x] Reproduce the historical browser origin failure and verify the repaired native sign-in in desktop and mobile Chromium. Verify the live sign-in page serves a secure one-use challenge.
- [x] Apply the verified login, owner, recovery, publication and audit schema changes after private production exports. Restore each export in isolated SQLite before applying the corresponding change.
- [x] Verify single-owner setup, username and password changes, and session revocation with fixture credentials.
- [x] Verify recovery expiry and replay protection with a mock mail transport. Verify owner-only Google sign-in with signed fixture tokens.
- [x] Exercise hosted dashboard and draft modules in Chromium and pass browser, deployment, production and local admin CI. [Module verification commit](https://github.com/mustafa-shah-tech/Portfolio/commit/fc0e222)
- [x] Verify reviewed CV pull request creation, stale-write protection, rollback review and live-status handling with simulated GitHub and public responses. [Publishing commit](https://github.com/mustafa-shah-tech/Portfolio/commit/1a04f59)
- [ ] Confirm that the existing owner can sign in and initialize the hosted account. Confirm authenticated access to production drafts and audit history.
- [ ] Configure and verify live recovery delivery and the owner Google client as documented in `admin-auth/README.md`.
- [ ] Configure a repository-scoped publishing credential and verify a real owner-approved publication through merge, deployment and public confirmation.
