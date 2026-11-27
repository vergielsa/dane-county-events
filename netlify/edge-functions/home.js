// Home page for search engines and faster first load (added Nov 27, 2026).
// Takes the normal built index.html and, before </head>, adds:
//   1. schema.org Event data (JSON-LD) for the first page of upcoming events — invisible to visitors, read by Google
//   2. window.__INITIAL_EVENTS__ so the app can show the first page right away instead of waiting on Railway
// Netlify's CDN keeps the result for 15 minutes, so Railway is asked at most a few times an hour.
// If Railway is slow or down, the page is served unchanged (exactly what visitors got before this existed).

const BACKEND = 'https://dane-county-backend-production.up.railway.app';
const SITE = 'https://danecountyevents.com';
const CACHE_OK = 'public, durable, s-maxage=900, stale-while-revalidate=86400';
const CACHE_FALLBACK = 'public, s-maxage=60';

// "7:00 PM" / "8:30 PM - 11 PM" → "19:00"; anything else (TBA) → null
function to24(time) {
  const m = String(time || '').match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!m) return null;
  let h = parseInt(m[1], 10) % 12;
  if (/pm/i.test(m[3])) h += 12;
  return `${String(h).padStart(2, '0')}:${m[2]}`;
}

// UTC offset in Chicago on that date, e.g. "-06:00" (handles daylight saving time)
function chicagoOffset(date) {
  try {
    const name = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', timeZoneName: 'shortOffset' })
      .formatToParts(new Date(`${date}T18:00:00Z`)).find(p => p.type === 'timeZoneName').value; // "GMT-6"
    const m = name.match(/GMT([+-])(\d{1,2})/);
    return m ? `${m[1]}${m[2].padStart(2, '0')}:00` : '-06:00';
  } catch {
    return '-06:00';
  }
}

function toSchemaEvent(e) {
  if (!e || !e.title || !/^\d{4}-\d{2}-\d{2}$/.test(e.date || '')) return null;
  const t = to24(e.time);
  const ev = {
    '@type': 'Event',
    name: e.title,
    startDate: t ? `${e.date}T${t}:00${chicagoOffset(e.date)}` : e.date,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: {
      '@type': 'Place',
      name: e.venue || 'Dane County, WI',
      address: { '@type': 'PostalAddress', addressRegion: 'WI', addressCountry: 'US' },
    },
    description: `${e.barType || e.category || 'Event'} at ${e.venue || 'Dane County, WI'}`,
    url: e.url || SITE,
  };
  if (/^free$/i.test(String(e.price || '').trim())) {
    ev.offers = { '@type': 'Offer', price: 0, priceCurrency: 'USD', url: e.url || SITE };
  }
  return ev;
}

const safeJson = obj => JSON.stringify(obj).replace(/</g, '\\u003c');

export default async (request, context) => {
  const page = await context.next();
  const type = page.headers.get('content-type') || '';
  if (!page.ok || !type.includes('text/html')) return page;
  const html = await page.text();

  const headers = new Headers(page.headers);
  headers.delete('content-length');
  headers.set('Cache-Control', 'public, max-age=0, must-revalidate');

  let data = null;
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 4000);
    // Same request the app makes for its first screen (All, page 1, sorted by date)
    const res = await fetch(`${BACKEND}/api/events/all?page=1&limit=50&sort=date`, { signal: ctl.signal });
    clearTimeout(timer);
    if (res.ok) data = await res.json();
  } catch {
    data = null;
  }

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
