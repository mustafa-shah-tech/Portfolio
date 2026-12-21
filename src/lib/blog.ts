import { getCollection, type CollectionEntry } from 'astro:content';
import { articleRetirements, mediaPath, publishedArticles } from '../data/portfolio-content.mjs';
import { renderEditorialMarkdown } from './editorial-markdown.mjs';

export const blogDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });

export async function getBlogPosts() {
  const markdown = (await getCollection('blog')).map(entry => ({ id: entry.id, data: entry.data, body: entry.body, entry }));
  const posts = new Map<string, {
    id: string;
    data: CollectionEntry<'blog'>['data'];
    body?: string;
    entry?: CollectionEntry<'blog'>;
    editorial?: ReturnType<typeof renderEditorialMarkdown>;
    featuredImage?: string;
  }>(markdown.map(post => [post.id, post]));
  for (const [id, released] of Object.entries(publishedArticles)) {
    const { article, body, featuredImage } = released;
    posts.set(id, {
      id, data: { ...article, date: new Date(article.date + 'T00:00:00Z') }, body,
      editorial: renderEditorialMarkdown(body,(id: string) => {
        const path = mediaPath(id);
        return path ? import.meta.env.BASE_URL.replace(/\/?$/, '/') + path : undefined;
      }),
      featuredImage,
    });
  }
  return [...posts.values()].filter(post => !Object.hasOwn(articleRetirements, post.id)).sort((a, b) => b.data.date.getTime() - a.data.date.getTime()
    || a.id.localeCompare(b.id));
}

export function readingTime(body = '') {
  // Exclude fenced examples, which readers may choose to study separately.
  const prose = body.replace(/^```[^\n]*\n[\s\S]*?^```[ \t]*$/gm, '');
  const words = prose.match(/\p{L}[\p{L}\p{M}\p{N}'’-]*/gu) ?? [];
  return Math.max(1, Math.ceil(words.length / 220));
}
