# Mustafa Shah | Software & Web Developer

<p align="center"><img src="public/favicon.svg" alt="Mustafa Shah MS monogram" width="96" /></p>

**Building Technology. Solving Real Problems.**

![Astro](https://img.shields.io/badge/Astro-BC52EE?style=flat-square&logo=astro&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white) ![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-181717?style=flat-square&logo=github&logoColor=white)

A personal portfolio for Mustafa Shah, a Software Developer & Web Developer building practical web applications, desktop utilities and digital products.

[Visit the portfolio](https://mustafa-shah-tech.github.io/Portfolio/) · [Projects](https://mustafa-shah-tech.github.io/Portfolio/projects/) · [Blog](https://mustafa-shah-tech.github.io/Portfolio/blog/) · [CV](https://mustafa-shah-tech.github.io/Portfolio/cv/) · [Contact](https://mustafa-shah-tech.github.io/Portfolio/contact/)

## Hosting

GitHub Pages is the current primary public and canonical portfolio. Cloudflare Workers remains a secondary mirror; the owner reports access via Proton VPN Netherlands but connection resets on normal Wi-Fi. This arrangement is temporary.

## Development

The active site uses Astro 7, TypeScript and CSS. Use Node.js 24 to match the deployment workflow.

```sh
npm ci
npm run dev
```

Open the local URL printed by Astro, including the `/Portfolio/` base path.

```sh
npm run check
npm test
npm run build
npm run preview
```

`npm run check` validates Astro and TypeScript. `npm test` exercises the public GitHub integrations and interactive demonstration logic. `npm run build` writes the static website and generated sitemap to `dist/`. Dependencies are recorded in `package-lock.json` for reproducible installations.

## Content and assets

| Location | Purpose |
| --- | --- |
| `src/pages/` | Home, About, Experience, Projects, Skills, Blog, CV, Contact and the custom 404 |
| `src/data/projects.ts` | Curated project content and public-source availability |
| `src/lib/github-repositories.mjs` | Public GitHub repository fetching and validation at build time |
| `src/components/RepositoryDirectory.astro` | Static repository list with optional search and language filters |
| `src/data/skills.ts` | Skills and related project links |
| `src/data/profile.ts` | Shared experience and education facts |
| `src/lib/github-activity.ts` | Bounded public event snapshot |
| `src/content/blog/` | Markdown articles with category, tags and publication date |
| `src/data/certificates.ts` | Owner-approved credentials and public issuer links |
| `src/data/contact.ts` | Contact buttons and the six social profile URLs |
| `src/data/site.ts` | Developer identity and shared search/social metadata |
| `src/layouts/SiteLayout.astro` | Navigation, metadata, structured data and footer |
| `src/styles/global.css` | Theme, responsive layout and progressive enhancement |
| `src/styles/fonts.css`, `src/assets/fonts/` | Locally hosted Manrope and DM Mono Latin fonts |
| `public/fonts/` | Original SIL Open Font License notices |
| `public/downloads/` | Searchable one-page and extended CV PDFs |
| `public/portrait-small.webp`, `public/portrait.webp` | Optimized variants of the original portrait |
| `public/social-preview.png` | Shared 1200 × 630 social preview image |
| `assets/social-preview.svg` | Editable source for the social preview artwork |

The homepage links to internal project profiles. Projects with private source code link to Contact; only publicly available repositories receive source links. Update `sourceAvailable` when a repository's visibility changes.

Astro builds from `src/` and copies `public/` to the deployment. The repository-root HTML file points to the official site. The original portrait and editable social artwork are kept in the assets directory. Contact information and branding live in the data files above.

## CV downloads

The online CV and PDF export read the same résumé and project data from `src/data/profile.ts` and `src/data/projects.ts`. Update those records before regenerating the downloads.

The optional PDF generator needs Node.js 24, Python 3.9 or later, ReportLab 4.4.9, and the static Noto Sans Regular and Bold TTFs. Use it from a Python environment with ReportLab installed.

```bash
python scripts/generate-cv-pdfs.py --font-dir /path/to/noto-sans
```

On Debian with the Noto Sans fonts installed, the default directory is `/usr/share/fonts/truetype/noto`. To check a new export before replacing the published PDFs, pass `--output-dir` with a scratch location. Verify that the short CV has one page and the extended CV has two, that the text copies in order, and that the embedded links open the expected destinations. The site build only serves the committed PDFs.

## Writing, demonstrations and certificates

Add technical articles under `src/content/blog/`. The build generates the archive, article routes and `/Portfolio/blog/feed.xml`. Link posts to a real project or repository when available. A new publication should provide reproducible details and cite sources.

Khaata’s ledger, DevToolbox’s JSON formatter and the Student Finance repayment calculator demonstrate individual workflows with synthetic examples and browser-only inputs. The full applications live in their respective repositories.

The certificate gallery is generated only when `src/data/certificates.ts` has entries. Before adding one, obtain the owner’s approval, verify its issuer, and confirm that its image and verification link can be published.

## Automatic public repository directory

The Projects page keeps the curated project profiles and adds a complete directory of public repositories owned by `mustafa-shah-tech`. It includes experiments, forks, archived repositories and the portfolio itself. Forks and archived entries receive visible labels. Repositories are sorted by most recent push, with a stable name order for ties; the primary language is GitHub's detected language, not a complete technology stack.

During the Astro build, `src/lib/github-repositories.mjs` requests GitHub's [public user repositories endpoint](https://docs.github.com/en/rest/repos/repos#list-repositories-for-a-user) without authentication. It follows validated pagination links, requires explicit public visibility and the correct owner, and constructs repository links from the approved owner and repository name. It accepts the list only after every page succeeds. No private-account endpoint, personal access token or browser API request is used.

GitHub descriptions are displayed as text. When one is absent, an existing curated project description is reused where the repository name matches. Other entries say that no GitHub description has been added. Add a description in a repository's GitHub About settings to update that entry on the next refresh. Repository names are not used to invent project summaries.

The complete list is rendered into static HTML and is available without JavaScript. Search and primary-language filters appear only after their controls are ready; filtering announces the result count, supports combined filters and provides a clear empty state. Filtering never makes an API request.

Each successful fetch replaces the directory in full. There is no committed repository snapshot or stale-data fallback. If the API fails, times out, returns an invalid response or cannot supply all pages, the build emits a warning and publishes the curated portfolio with a directory-unavailable message and a GitHub link. Tests cover these failure cases and the public-only boundary.

The directory reflects visibility at build time. A newly private or deleted repository disappears from the automatic directory on the next successful refresh; previously published HTML cannot be withdrawn instantly. Curated profiles and their `sourceAvailable` flags remain editorial content and should be reviewed separately when source visibility changes.

## Accessibility and font loading

The shared layout provides a keyboard skip link, a focusable main-content target and visible focus indicators. On screens up to 900px, the menu opens a right-side push drawer: the entire page, including its header, slides left to make room. The drawer uses a native modal dialog outside the moving page wrapper, keeping focus inside the navigation and the background inactive. Its close button receives initial focus. Close, Escape, tapping the exposed page or choosing a link dismisses it; focus returns to the opener when appropriate. Switching to desktop closes the drawer and restores ordinary navigation.

The drawer locks background scrolling while open, preserves the current scroll position, and respects reduced motion. Its navigation remains available as ordinary header links without JavaScript or modal-dialog support. Desktop and mobile links share one source list. The theme control announces the theme it will switch to. The header and footer use the same MS artwork as the favicon. Decorative project marks are hidden from assistive technology.

Page content is visible before JavaScript runs. Motion preferences apply to scrolling and drawer transitions. A saved theme choice takes precedence over the browser’s system preference.

Manrope and DM Mono are served from this site rather than requested through Google Fonts at runtime. Vite fingerprints the three WOFF2 files; the main Manrope font is preloaded, and all faces use `font-display: swap`. The Latin files total 54,340 bytes. Their original licenses are distributed in `public/fonts/`. To replace a font, update its CSS declaration, asset, license and any corresponding preload together.

When changing layout or navigation, check keyboard Tab/Shift+Tab, Enter, Escape, skip-to-content, both themes, reduced motion, and mobile/desktop layouts. Run the production build before checking URLs under `/Portfolio/`; confirm that generated CSS and font URLs resolve. Keep measured lab or field performance results separate from build-size observations.

## GitHub Pages deployment

The public URL is `https://mustafa-shah-tech.github.io/Portfolio/`. `astro.config.mjs` sets the site origin, `/Portfolio` base and trailing slashes. Keep these settings and public URLs consistent when moving to a custom domain.

In **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**. Publishing from a branch invokes the legacy Jekyll build, which cannot build the Astro source.

`.github/workflows/deploy.yml` runs dependency installation, Astro checks, public GitHub integration tests and the production build for pull requests. A successful push to `main` also uploads `dist/` and deploys it to Pages. Separate concurrency groups keep PR builds from cancelling main-branch deployment runs.

The same workflow is scheduled daily at **02:17 UTC / 07:17 Pakistan time** to refresh the repository directory and activity feed. To refresh it manually, open **Actions → Build and deploy portfolio → Run workflow**, selecting `main`. A push to `main` also refreshes it. GitHub [documents that scheduled runs may be delayed or dropped](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule); schedules in public repositories are disabled after 60 days without repository activity. Re-enable the workflow in Actions if that occurs. The displayed update time records the build's repository check, not a promise of real-time synchronization.

## Search and social metadata

Each indexable page provides its own title, description and absolute canonical URL. The custom 404 is excluded from the sitemap and carries a noindex directive. The shared layout emits Open Graph and X/Twitter card metadata and JSON-LD. Articles add BlogPosting markup, and applicable project pages add BreadcrumbList and SoftwareApplication. The About page is a `ProfilePage` with Mustafa Shah as its `Person` main entity. Other pages use the appropriate page type and refer to the same stable person identifier. `sameAs` uses the six supplied social profile URLs; it does not establish external account verification.

The official `@astrojs/sitemap` integration generates the sitemap from built routes:

- [Sitemap index](https://mustafa-shah-tech.github.io/Portfolio/sitemap-index.xml)
- [Page sitemap](https://mustafa-shah-tech.github.io/Portfolio/sitemap-0.xml)

Every page links to the generated sitemap index in its HTML head. No artificial modification dates are emitted. The old repository-root `sitemap.xml` is legacy input and is not used by Astro.

A `robots.txt` file only controls crawling at the host root, `https://mustafa-shah-tech.github.io/robots.txt`. A file at `/Portfolio/robots.txt` cannot govern crawling. This project does not deploy the legacy root `robots.txt` into its subdirectory or claim to control the account-level host. See [Google's robots.txt guidance](https://developers.google.com/crawling/docs/robots-txt/create-robots-txt).

### Google Search Console

The URL-prefix property is `https://mustafa-shah-tech.github.io/Portfolio/`. The shared layout in `src/layouts/SiteLayout.astro` contains the exact HTML verification tag issued by Google Search Console for the owner's account. Keep this tag deployed after verification: Google periodically [rechecks ownership](https://support.google.com/webmasters/answer/9008080). Preserve any other owners' verification tokens if additional methods are added later.

In Search Console, submit `sitemap-index.xml` for this property, then inspect the homepage and About page. The full sitemap URL is `https://mustafa-shah-tech.github.io/Portfolio/sitemap-index.xml`. A successful sitemap fetch confirms that Google can read the sitemap; it does not mean every listed page has been crawled or indexed. Search Console is the source of truth for verification, sitemap processing and indexing status.

Use [Google's Rich Results Test](https://search.google.com/test/rich-results) to assess the deployed About page. The repository's build and structural checks are not a substitute for Google's own validation. Structured data and sitemaps help describe and discover content; they do not guarantee indexing, rich results or a Knowledge Panel. See [ProfilePage documentation](https://developers.google.com/search/docs/appearance/structured-data/profile-page) and [sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).

See [digital presence and search monitoring](docs/digital-presence.md) for account verification steps, profile consistency, search metrics and the Knowledge Panel strategy.
