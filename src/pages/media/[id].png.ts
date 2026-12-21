import type { APIRoute } from 'astro';
import { Buffer } from 'node:buffer';
import { mediaPath, publishedMedia } from '../../data/portfolio-content.mjs';

export function getStaticPaths() {
  return Object.keys(publishedMedia).filter(mediaPath).map(id => ({ params: { id } }));
}

export const GET: APIRoute = ({ params }) => {
  const id = params.id ?? '';
  if (!mediaPath(id)) return new Response(null, { status: 404 });
  const bytes = Uint8Array.from(Buffer.from(publishedMedia[id].png, 'base64'));
  return new Response(bytes, { headers: { 'Content-Type': 'image/png', 'X-Content-Type-Options': 'nosniff' } });
};
