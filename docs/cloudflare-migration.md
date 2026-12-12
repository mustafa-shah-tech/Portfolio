# Cloudflare Workers migration

Source: `mustafa-shah-tech/Portfolio`, branch `main`. Keep GitHub Pages available until cutover checks pass.

## Deployment configuration

- Worker: `portfolio`
- Target primary URL: https://portfolio.musstafashah.workers.dev/
- Build command: `bash scripts/build-cloudflare.sh`
- Deploy command: `npx wrangler deploy`
- Root directory: `/`
- Node.js: 24
- Static assets: `./dist`

Astro selects the Cloudflare origin and root base when PORTFOLIO_HOST=cloudflare or WORKERS_CI is enabled. The default build retains the GitHub Pages origin and /Portfolio base.

## CV generation

The Cloudflare script creates a temporary Python environment, uses Noto Sans fonts (with an upstream download fallback), installs pinned ReportLab and pypdf versions, generates both CVs with the Cloudflare URL, and checks page counts, name, email and link annotations before building Astro. The original GitHub Pages workflow retains its own CV generation. Pin and verify fallback font downloads in a future reproducibility improvement.

## Security and crawler configuration

Cloudflare static assets receive the headers in public/_headers. Legacy /Portfolio paths on Cloudflare use public/_redirects. The host-aware robots.txt endpoint and sitemap use the selected build origin. GitHub Pages still has its own canonical URLs; cross-domain consolidation is pending. Do not submit the new sitemap for indexing until cutover checks pass.

The dependency audit identified moderate vulnerabilities in the Astro/SVGO/css-select/css-what dependency chain. Do not force a breaking Astro downgrade. Review compatible upstream fixes.

## Release checklist

- Verify latest Cloudflare deployment and GitHub Actions results.
- Verify all public routes, both themes, navigation, interactive demos, local assets, and 404 responses.
- Verify both CV PDFs, exact page counts, printed layout and contact links.
- Verify canonical URLs, sitemap-index.xml, sitemap entries, robots.txt, RSS and structured data.
- Verify security response headers and legacy path redirects.
- Check internal links for unintended references to the old host.
- Confirm GitHub Pages remains accessible at https://mustafa-shah-tech.github.io/Portfolio/.
- Plan cross-domain canonical consolidation and old-domain forwarding before SEO submission.
- Record final test results and cutover decision.

A successful build or homepage screenshot alone does not establish complete migration readiness.
