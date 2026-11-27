// Home page for search engines and faster first load (added Nov 27, 2026).
// Takes the normal built index.html and, before </head>, adds:
//   1. schema.org Event data (JSON-LD) for the first page of upcoming events — invisible to visitors, read by Google
//   2. window.__INITIAL_EVENTS__ so the app can show the first page right away instead of waiting on Railway
// Netlify's CDN keeps the result for 15 minutes, so Railway is asked at most a few times an hour.
// If Railway is slow or down, the page is served unchanged (exactly what visitors got before this existed).

import { toSchemaEvent, safeJson, backendJson } from '../shared/site.js';

const CACHE_OK = 'public, durable, s-maxage=900, stale-while-revalidate=86400';
const CACHE_FALLBACK = 'public, s-maxage=60';

export default async (request, context) => {
  const page = await context.next();
  const type = page.headers.get('content-type') || '';
  if (!page.ok || !type.includes('text/html')) return page;
  const html = await page.text();

  const headers = new Headers(page.headers);
  headers.delete('content-length');
  headers.set('Cache-Control', 'public, max-age=0, must-revalidate');

  // Same request the app makes for its first screen (All, page 1, sorted by date)
  const { data } = await backendJson('/api/events/all?page=1&limit=50&sort=date');

  if (!data || !Array.isArray(data.events) || !data.events.length) {
    headers.set('Netlify-CDN-Cache-Control', CACHE_FALLBACK);
    return new Response(html, { status: 200, headers });
  }

  const graph = data.events.map(toSchemaEvent).filter(Boolean);
  const initial = {
    events: data.events,
    total: data.total || data.events.length,
    totalPages: data.totalPages || 1,
    builtAt: new Date().toISOString(),
  };
  const inject =
    `<script type="application/ld+json">${safeJson({ '@context': 'https://schema.org', '@graph': graph })}</script>` +
    `<script>window.__INITIAL_EVENTS__=${safeJson(initial)};</script>`;

  headers.set('Netlify-CDN-Cache-Control', CACHE_OK);
  return new Response(html.replace('</head>', `${inject}</head>`), { status: 200, headers });
};

export const config = { path: '/', cache: 'manual' };
