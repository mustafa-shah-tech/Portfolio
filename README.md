# Mustafa Shah | Software & Web Developer

**Building Technology. Solving Real Problems.**

A personal portfolio for Mustafa Shah, a Software Developer & Web Developer building practical web applications, desktop utilities and digital products.

[Visit the portfolio](https://mustafa-shah-tech.github.io/Portfolio/) · [Projects](https://mustafa-shah-tech.github.io/Portfolio/projects/) · [CV](https://mustafa-shah-tech.github.io/Portfolio/cv/) · [Contact](https://mustafa-shah-tech.github.io/Portfolio/contact/)

## Development

The active site uses Astro 5, TypeScript and CSS. Use Node.js 22.12 or later within the Node 22 release line, matching the deployment workflow.

```sh
npm ci
npm run dev
```

Open the local URL printed by Astro, including the `/Portfolio/` base path.

```sh
npm run check
npm run build
npm run preview
```

`npm run check` validates Astro and TypeScript. `npm run build` writes the static website and generated sitemap to `dist/`. Dependencies are recorded in `package-lock.json` for reproducible installations.

## Content and assets

| Location | Purpose |
| --- | --- |
| `src/pages/` | Home, About, Projects, Skills, CV and Contact pages |
| `src/data/projects.ts` | Curated project content and public-source availability |
| `src/data/skills.ts` | Skills and related project links |
| `src/data/contact.ts` | Contact buttons and the six social profile URLs |
| `src/data/site.ts` | Developer identity and shared search/social metadata |
| `src/layouts/SiteLayout.astro` | Navigation, metadata, structured data and footer |
| `src/styles/global.css` | Theme, responsive layout and progressive enhancement |
| `public/downloads/` | Searchable one-page and extended CV PDFs |
| `public/social-preview.png` | Shared 1200 × 630 social preview image |
| `assets/social-preview.svg` | Editable source for the social preview artwork |

The homepage links to internal project profiles. Projects with private source code link to Contact; only publicly available repositories receive source links. Update `sourceAvailable` when a repository's visibility changes.

The original root `index.html`, `css/`, `js/` and image assets are retained as legacy source. Astro builds from `src/` and copies `public/`; those legacy pages are not the deployed website. Contact information and branding in the active site are maintained in the data files above.

## GitHub Pages deployment

The public URL is `https://mustafa-shah-tech.github.io/Portfolio/`. `astro.config.mjs` sets the site origin, `/Portfolio` base and trailing slashes. Keep these settings and public URLs consistent when moving to a custom domain.

In **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**. Publishing from a branch invokes the legacy Jekyll build, which cannot build the Astro source.

`.github/workflows/deploy.yml` runs dependency installation, Astro checks and the production build for pull requests. A successful push to `main` also uploads `dist/` and deploys it to Pages. Separate concurrency groups keep PR builds from cancelling main-branch deployment runs.

## Search and social metadata

Each page provides its own title, description and absolute canonical URL. The shared layout emits Open Graph and X/Twitter card metadata and JSON-LD. The About page is a `ProfilePage` with Mustafa Shah as its `Person` main entity. Other pages use the appropriate page type and refer to the same stable person identifier. `sameAs` uses the six supplied social profile URLs; it does not establish external account verification.

The official `@astrojs/sitemap` integration generates the sitemap from built routes:

- [Sitemap index](https://mustafa-shah-tech.github.io/Portfolio/sitemap-index.xml)
- [Page sitemap](https://mustafa-shah-tech.github.io/Portfolio/sitemap-0.xml)

Every page links to the generated sitemap index in its HTML head. No artificial modification dates are emitted. The old repository-root `sitemap.xml` is legacy input and is not used by Astro.

A `robots.txt` file only controls crawling at the host root, `https://mustafa-shah-tech.github.io/robots.txt`. A file at `/Portfolio/robots.txt` cannot govern crawling. This project does not deploy the legacy root `robots.txt` into its subdirectory or claim to control the account-level host. See [Google's robots.txt guidance](https://developers.google.com/crawling/docs/robots-txt/create-robots-txt).

### Search Console follow-up

After deployment, the site owner can verify the URL-prefix property `https://mustafa-shah-tech.github.io/Portfolio/` in Google Search Console, submit `sitemap-index.xml`, and inspect the homepage and About page. A verification file or token must come from the actual Search Console account; none is fabricated or preconfigured here.

Use [Google's Rich Results Test](https://search.google.com/test/rich-results) to assess the deployed About page. The repository's build and structural checks are not a substitute for Google's own validation. Structured data and sitemaps help describe and discover content; they do not guarantee indexing, rich results or a Knowledge Panel. See [ProfilePage documentation](https://developers.google.com/search/docs/appearance/structured-data/profile-page) and [sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).
