import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { canonicalHome } from './src/data/canonical.mjs';
import { canonicalPageKey, pageMetadata } from './src/data/portfolio-content.mjs';

const cloudflare = process.env.WORKERS_CI === '1' || process.env.WORKERS_CI === 'true' || process.env.PORTFOLIO_HOST === 'cloudflare';

export default defineConfig({
  site: cloudflare ? 'https://portfolio.musstafashah.workers.dev' : 'https://mustafa-shah-tech.github.io',
  base: cloudflare ? '/' : '/Portfolio',
  output: 'static',
  trailingSlash: 'always',
  integrations: [sitemap({
    serialize: (item) => ({ ...item, url: cloudflare ? new URL(new URL(item.url).pathname.slice(1), canonicalHome).href : item.url }),
    filter: (url) => {
      const path = new URL(url).pathname;
      const route = cloudflare ? path : path.replace(/^\/Portfolio(?=\/|$)/, '');
      return !/\/404(?:\.html)?\/?$/.test(route) && pageMetadata[canonicalPageKey(route)]?.sitemap !== false;
    },
  })],
  build: {
    format: 'directory',
  },
});
