// /sitemap.xml for Google (added Nov 27, 2026). The site is one page today, so the sitemap lists the home page
// with today's date (the event list on it changes daily). Individual event pages can be added here later.
export default async () => {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date());
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://danecountyevents.com/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>
`;
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Netlify-CDN-Cache-Control': 'public, durable, s-maxage=3600',
    },
  });
};

export const config = { path: '/sitemap.xml', cache: 'manual' };
