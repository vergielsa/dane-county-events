// /sitemap.xml for Google (added Nov 27, 2026): the home page plus one link per upcoming event
// (danecountyevents.com/event/...), from the backend's /api/events/sitemap. Cached for an hour.
// If the backend is down, it lists just the home page (short cache, so the full list comes back quickly).
import { backendJson, SITE } from '../shared/site.js';

const xmlEscape = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export default async () => {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date());
  const { data } = await backendJson('/api/events/sitemap', 8000);
  const links = (data && Array.isArray(data.links) ? data.links : []).slice(0, 45000);

  const urls = [
    `  <url>\n    <loc>${SITE}/</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>`,
    ...links.map(l => `  <url>\n    <loc>${xmlEscape(SITE + l.path)}</loc>\n    <changefreq>daily</changefreq>\n    <priority>0.6</priority>\n  </url>`),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Netlify-CDN-Cache-Control': links.length ? 'public, durable, s-maxage=3600' : 'public, s-maxage=120',
    },
  });
};

export const config = { path: '/sitemap.xml', cache: 'manual' };
