import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { canonicalHome } from './src/data/canonical.mjs';

const cloudflare = process.env.WORKERS_CI === '1' || process.env.WORKERS_CI === 'true' || process.env.PORTFOLIO_HOST === 'cloudflare';

export default defineConfig({
  site: cloudflare ? 'https://portfolio.musstafashah.workers.dev' : 'https://mustafa-shah-tech.github.io',
  base: cloudflare ? '/' : '/Portfolio',
  output: 'static',
  trailingSlash: 'always',
  integrations: [sitemap({
    serialize: (item) => ({ ...item, url: cloudflare ? new URL(new URL(item.url).pathname.slice(1), canonicalHome).href : item.url }),
    filter: (url) => !/\/404(?:\.html)?\/?$/.test(new URL(url).pathname),
  })],
  build: {
    format: 'directory',
  },
});
