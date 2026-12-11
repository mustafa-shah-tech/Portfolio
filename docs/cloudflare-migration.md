# Cloudflare Workers deployment (parallel preview)

The portfolio remains on GitHub Pages while testing the Cloudflare Worker.

## Setup

- Cloudflare Worker project name: `mustafa-shah` (must match `wrangler.jsonc`).
- Git repository: `mustafa-shah-tech/Portfolio`, production branch: `main`.
- Build command: `npm run build`.
- Deploy command: `npx wrangler@latest deploy`.
- Preview command: `npx wrangler@latest versions upload` (or use Cloudflare dashboard default preview command).
- Node.js: 24 (set `NODE_VERSION=24` if Cloudflare does not detect it).

The `assets.base_path` is deliberately `/Portfolio`. Thus preview paths are `https://mustafa-shah.<account-subdomain>.workers.dev/Portfolio/` and nested routes like `/Portfolio/projects/`. The Worker root path is not the homepage during this parallel-preview stage.

**SEO caution:** Astro canonical links, sitemap, social images and CV portfolio links still point to GitHub Pages, the current primary domain. Do not submit the Worker preview domain for indexing. This is intentional until the canonical migration is scheduled.

**CV note:** The repo contains prebuilt CV PDFs. GitHub Pages refreshes them using `scripts/generate-cv-pdfs.py` in GitHub Actions. Cloudflare's standard `npm run build` deploy currently uses those committed PDFs, which may be older than the generated GitHub Pages copies. When making Cloudflare the primary host, integrate reproducible PDF generation into its build and verify the downloads before switching canonical URLs.

**Validation:** Check `/Portfolio/`, `/Portfolio/about/`, `/Portfolio/projects/`, `/Portfolio/blog/`, `/Portfolio/cv/`, `/Portfolio/downloads/mustafa-shah-cv.pdf` and `/Portfolio/sitemap-index.xml`. Check page assets, both themes, navbar, demos, and error response. Preserve GitHub Pages until verified.
