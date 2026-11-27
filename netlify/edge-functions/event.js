// Individual event links: danecountyevents.com/event/<slug>-<YYYY-MM-DD>-<key> (added Nov 27, 2026).
// Visitors get the normal home page, with the list starting on that event's day and the page scrolled to the event.
// Google gets a page of its own: the event's title, description, link preview tags and schema.org Event data.
// public/_redirects serves index.html for /event/*, so context.next() returns the normal app page.
// Past or unknown events redirect to the home page. If Railway is down, the plain page is served (the app then
// shows the normal home list).

import { toSchemaEvent, safeJson, backendJson, escapeAttr, SITE } from '../shared/site.js';

const CACHE_OK = 'public, durable, s-maxage=900, stale-while-revalidate=86400';
const CACHE_FALLBACK = 'public, s-maxage=60';

function niceDate(date) {
  const d = new Date(`${date}T12:00:00Z`);
  return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }).format(d);
}

function setMeta(html, { title, description, url }) {
  const t = escapeAttr(title), d = escapeAttr(description), u = escapeAttr(url);
  return html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${t}</title>`)
    .replace(/(<meta\s+name="description"\s+content=")[^"]*(")/, `$1${d}$2`)
    .replace(/(<link\s+rel="canonical"\s+href=")[^"]*(")/, `$1${u}$2`)
    .replace(/(<meta\s+property="og:url"\s+content=")[^"]*(")/, `$1${u}$2`)
    .replace(/(<meta\s+property="og:title"\s+content=")[^"]*(")/, `$1${t}$2`)
    .replace(/(<meta\s+property="og:description"\s+content=")[^"]*(")/, `$1${d}$2`);
}

export default async (request, context) => {
  const url = new URL(request.url);
  const key = (url.pathname.replace(/\/+$/, '').split('-').pop() || '').toLowerCase();

  const page = await context.next();
  const type = page.headers.get('content-type') || '';
  if (!page.ok || !type.includes('text/html')) return page;
  const html = await page.text();
  const headers = new Headers(page.headers);
  headers.delete('content-length');
  headers.set('Cache-Control', 'public, max-age=0, must-revalidate');

  const { status, data } = /^[0-9a-z]{4,10}$/.test(key) ? await backendJson(`/api/events/focus/${key}`) : { status: 404, data: null };

  if (status === 404) {
    return new Response(null, {
      status: 301,
      headers: { Location: `${SITE}/`, 'Netlify-CDN-Cache-Control': 'public, durable, s-maxage=3600' },
    });
  }
  if (!data || !data.event || !data.list) {
    headers.set('Netlify-CDN-Cache-Control', CACHE_FALLBACK);
    return new Response(html, { status: 200, headers });
  }

  const e = data.event;
  const when = `${niceDate(e.date)}${e.time && e.time !== 'TBA' ? `, ${e.time}` : ''}`;
  const venue = e.venue || 'Dane County, WI';
  const pageUrl = `${SITE}${e.path || url.pathname}`;
  const meta = {
    title: `${e.title} – ${when} at ${venue} | Dane County Events`,
    description: `${e.barType || e.category || 'Event'} at ${venue} on ${when}. Free guide to live music, trivia, karaoke and bar nights in Madison and Dane County, WI.`,
    url: pageUrl,
  };
  const schema = toSchemaEvent(e);
  const initial = {
    events: data.list.events || [],
    total: data.list.total || 0,
    totalPages: data.list.totalPages || 1,
    from: data.from,
    focusId: e.id,
    builtAt: new Date().toISOString(),
  };
  const inject =
    (schema ? `<script type="application/ld+json">${safeJson({ '@context': 'https://schema.org', ...schema, url: pageUrl })}</script>` : '') +
    `<script>window.__INITIAL_EVENTS__=${safeJson(initial)};</script>`;

  headers.set('Netlify-CDN-Cache-Control', CACHE_OK);
  return new Response(setMeta(html, meta).replace('</head>', `${inject}</head>`), { status: 200, headers });
};

export const config = { path: '/event/*', cache: 'manual' };
