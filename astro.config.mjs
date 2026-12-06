import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://mustafa-shah-tech.github.io',
  base: '/Portfolio',
  output: 'static',
  trailingSlash: 'always',
  build: {
    format: 'directory',
  },
});
