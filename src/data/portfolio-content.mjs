import data from './portfolio-content.json' with { type: 'json' };

/** @type {Record<string, any>} */
const content = data;
export const publishedContentJson = JSON.stringify(content);
export const biographyOverride = content.profile ?? {};
export const skillsOverride = content.skills ?? {};
export const certificateOverride = content.certificates;
export const pageMetadata = content.seo ?? {};
export const projectOverrides = content.projects ?? {};

export function canonicalPageKey(path) {
  const route = path.replace(/^\/|\/$/g, '');
  if (!route) return 'home';
  if (route.startsWith('projects/')) return 'project-' + route.slice(9);
  if (route.startsWith('blog/')) return 'article-' + route.slice(5);
  return route;
}
