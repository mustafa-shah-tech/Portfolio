import data from './portfolio-content.json' with { type: 'json' };

/** @type {Record<string, any>} */
const content = data;
export const publishedContentJson = JSON.stringify(content);
export const biographyOverride = content.profile ?? {};
export const skillsOverride = content.skills ?? {};
export const certificateOverride = content.certificates;
export const pageMetadata = content.seo ?? {};
/** @type {Record<string, Record<string, unknown> & { order?: number }>} */
export const projectOverrides = content.projects ?? {};
/** @type {Record<string, {article: { title: string, description: string, date: string, category: string, tags: string[], project?: { label: string, path: string } }, body: string}>} */
export const publishedArticles = content.articles ?? {};
/** @type {{id: string, value: string}[] | undefined} */
export const publicContactChannels = content.contact;
/** @type {Record<string, {start: string | null, end: string | null, note: string}>} */
export const publicHistoryDetails = content.history ?? {};

export function historyDates(id){
  const entry=publicHistoryDetails[id];
  return entry?.start ? [entry.start,entry.end].filter(Boolean).join(' – ') : '';
}

export function canonicalPageKey(path) {
  const route = path.replace(/^\/|\/$/g, '');
  if (!route) return 'home';
  if (route.startsWith('projects/')) return 'project-' + route.slice(9);
  if (route.startsWith('blog/')) return 'article-' + route.slice(5);
  return route;
}
