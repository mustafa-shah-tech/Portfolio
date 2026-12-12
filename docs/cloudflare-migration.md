# Cloudflare Workers migration (parallel deployment)

The source is `mustafa-shah-tech/Portfolio`, branch `main`. Keep the existing GitHub Pages deployment online during the migration.

## Current Cloudflare configuration

- Worker name: `portfolio`
- Public preview: `https://portfolio.musstafashah.workers.dev/`
- Git-linked Cloudflare Workers Builds settings:
  - Build command: `PORTFOLIO_HOST=cloudflare npm run build`
  - Deploy command: `npx wrangler deploy`
  - Root directory: `/`
  - Node.js: 24.
- Wrangler serves static assets from `./dist` at URL base path `/`.
- Astro uses `/` for Cloudflare when `PORTFOLIO_HOST=cloudflare`, but retains `/Portfolio/` for GitHub Pages (default). The GitHub Pages workflow is unchanged.

## SEO and public URL migration

The current Astro `site` setting remains `https://mustafa-shah-tech.github.io`. Consequently, the generated Cloudflare preview may have GitHub Pages canonical URLs and sitemap origins, and **must not yet be considered the permanent primary site**.

Do not request Google or Bing indexing of the Cloudflare domain until the final move is tested. When approved for cutover, implement host-specific `site` values, verify resulting canonical tags, robots and sitemap URLs, and create explicit cross-domain redirects where possible. The GitHub Pages domain is managed by GitHub and does not automatically redirect to Workers.

## CV generation

Committed prebuilt PDFs are copied into a Cloudflare build that runs only `npm run build`. GitHub Pages regenerates CVs with `scripts/generate-cv-pdfs.py` and Noto Sans fonts in GitHub Actions. This means Cloudflare's CV PDFs can be older than the generated GitHub Pages versions.

Before promoting Cloudflare as the primary site, choose and verify a reproducible CV build workflow (e.g. GitHub Actions generating both PDFs before uploading the Worker bundle), including font installation, exact 1-page/2-page assertions, mail link annotation checks and the portfolio URL in each PDF. Avoid introducing an untested Python/font install into the Workers Builds command.

## Smoke-test checklist

- `/`, `/about/`, `/projects/`, `/projects/khaata/`, `/blog/`, `/cv/`, `/contact/`
- `/downloads/mustafa-shah-cv.pdf`, `/downloads/mustafa-shah-cv-extended.pdf`, `/sitemap-index.xml`, `/blog/feed.xml`
- Visual assets, local fonts, navigation drawer, both themes, interactive demonstrations, and 404 responses
- No cross-host GitHub Pages `/Portfolio/` links in Cloudflare navigation or assets
- GitHub Pages remains available at `https://mustafa-shah-tech.github.io/Portfolio/`.

Do not infer successful end-to-end validation from a single mobile homepage screenshot. Continue with release checks, dependency review, and CV freshness validation before cutover.
