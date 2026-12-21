import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { appendFile } from 'node:fs/promises';
import { canonicalHome } from './src/data/canonical.mjs';
import { articleRetirements, canonicalPageKey, pageMetadata, projectRedirects, publishedArticles } from './src/data/portfolio-content.mjs';
import originalArticles from './admin-auth/blog-source.mjs';
import { projects } from './src/data/projects.ts';

const cloudflare = process.env.WORKERS_CI === '1' || process.env.WORKERS_CI === 'true' || process.env.PORTFOLIO_HOST === 'cloudflare';
const base = cloudflare ? '/' : '/Portfolio';
const redirectTo = route => ({ status:301, destination:cloudflare?route:base+route });
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const articleRedirects = Object.entries(articleRetirements).flatMap(([from,to]) => {
  if (!slug.test(from)) throw new Error('Invalid retired article slug');
  if (to === null) return [];
  if (!slug.test(to) || Object.hasOwn(articleRetirements,to) ||
    (!Object.hasOwn(originalArticles,to) && !Object.hasOwn(publishedArticles,to))) {
    throw new Error('Article redirect must lead directly to a published article');
  }
  return [[`/blog/${from}/`, redirectTo(`/blog/${to}/`)]];
});
const publishedProjects = new Set(projects.map(project => project.slug));
const redirects = Object.fromEntries([...articleRedirects,...Object.entries(projectRedirects).map(([from,to]) => {
  if(!slug.test(from)||!slug.test(to)||publishedProjects.has(from)||!publishedProjects.has(to)){
    throw new Error('Project redirects require an unused slug and a published destination');
  }
  return [`/projects/${from}/`, redirectTo(`/projects/${to}/`)];
})]);

export default defineConfig({
  site: cloudflare ? 'https://portfolio.musstafashah.workers.dev' : 'https://mustafa-shah-tech.github.io',
  base,
  output: 'static',
  trailingSlash: 'always',
  redirects,
  integrations: [sitemap({
    serialize: (item) => ({ ...item, url: cloudflare ? new URL(new URL(item.url).pathname.slice(1), canonicalHome).href : item.url }),
    filter: (url) => {
      const path = new URL(url).pathname;
      const route = cloudflare ? path : path.replace(/^\/Portfolio(?=\/|$)/, '');
      return !/\/404(?:\.html)?\/?$/.test(route) && !Object.hasOwn(redirects,route) && pageMetadata[canonicalPageKey(route)]?.sitemap !== false;
    },
  }), {
    name: 'portfolio-public-redirects',
    hooks: {
      'astro:build:done': async ({ dir }) => {
        const rules = Object.entries(redirects).map(([from,{destination}]) => `${from} ${destination} 301`);
        if (cloudflare && rules.length) await appendFile(new URL('_redirects',dir),'\n'+rules.join('\n')+'\n');
      },
    },
  }],
  build: {
    format: 'directory',
  },
});
