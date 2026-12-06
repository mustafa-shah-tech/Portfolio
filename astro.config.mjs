import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://mustafa-shah-tech.github.io',
  base: '/Portfolio',
  output: 'static',
  trailingSlash: 'always',
  integrations: [sitemap({
    filter: (url) => !/\/404(?:\.html)?\/?$/.test(new URL(url).pathname),
  })],
  build: {
    format: 'directory',
  },
});
