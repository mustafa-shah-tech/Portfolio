import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

const cloudflare = process.env.WORKERS_CI === '1' || process.env.WORKERS_CI === 'true' || process.env.PORTFOLIO_HOST === 'cloudflare';

export default defineConfig({
  site: cloudflare ? 'https://portfolio.musstafashah.workers.dev' : 'https://mustafa-shah-tech.github.io',
  base: cloudflare ? '/' : '/Portfolio',
  output: 'static',
  trailingSlash: 'always',
  integrations: [sitemap({
    filter: (url) => !/\/404(?:\.html)?\/?$/.test(new URL(url).pathname),
  })],
  build: {
    format: 'directory',
  },
});
