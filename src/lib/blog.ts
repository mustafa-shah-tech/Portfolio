import { getCollection } from 'astro:content';

export const blogDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });

export async function getBlogPosts() {
  return (await getCollection('blog')).sort((a, b) => b.data.date.getTime() - a.data.date.getTime()
    || a.id.localeCompare(b.id));
}

export function readingTime(body = '') {
  // Exclude fenced examples, which readers may choose to study separately.
  const prose = body.replace(/^```[^\n]*\n[\s\S]*?^```[ \t]*$/gm, '');
  const words = prose.match(/\p{L}[\p{L}\p{M}\p{N}'’-]*/gu) ?? [];
  return Math.max(1, Math.ceil(words.length / 220));
}
