import type { APIRoute } from 'astro';
import { getBlogPosts } from '../../lib/blog';

const escapeXml = (value: string) => value
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

export const GET: APIRoute = async ({ site }) => {
  if (!site) throw new Error('The RSS feed requires a public site URL.');
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  const blog = new URL(`${base}blog/`, site);
  const feed = escapeXml(new URL('feed.xml', blog).href);
  const posts = await getBlogPosts();
  const lastBuildDate = posts.length ? `<lastBuildDate>${posts[0].data.date.toUTCString()}</lastBuildDate>` : '';
  const items = posts.map(({ id, data }) => {
    const url = escapeXml(new URL(`${id}/`, blog).href);
    const categories = [...new Set([data.category, ...data.tags])].map((label) => `<category>${escapeXml(label)}</category>`).join('');
    return `<item><title>${escapeXml(data.title)}</title><description>${escapeXml(data.description)}</description><link>${url}</link><guid isPermaLink="true">${url}</guid><pubDate>${data.date.toUTCString()}</pubDate>${categories}</item>`;
  }).join('');

  return new Response(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Mustafa Shah | Technical Blog</title><description>Implementation notes on web applications and developer tools.</description><link>${escapeXml(blog.href)}</link><language>en</language>${lastBuildDate}<atom:link href="${feed}" rel="self" type="application/rss+xml"/>${items}</channel></rss>`, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
};
