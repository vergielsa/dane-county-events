// Helpers shared by the Netlify edge functions (home page and /event/* links).

export const BACKEND = 'https://dane-county-backend-production.up.railway.app';
export const SITE = 'https://danecountyevents.com';

// "7:00 PM" / "8:30 PM - 11 PM" → "19:00"; anything else (TBA) → null
export function to24(time) {
  const m = String(time || '').match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!m) return null;
  let h = parseInt(m[1], 10) % 12;
  if (/pm/i.test(m[3])) h += 12;
  return `${String(h).padStart(2, '0')}:${m[2]}`;
}

// UTC offset in Chicago on that date, e.g. "-06:00" (handles daylight saving time)
export function chicagoOffset(date) {
  try {
    const name = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', timeZoneName: 'shortOffset' })
      .formatToParts(new Date(`${date}T18:00:00Z`)).find(p => p.type === 'timeZoneName').value; // "GMT-6"
    const m = name.match(/GMT([+-])(\d{1,2})/);
    return m ? `${m[1]}${m[2].padStart(2, '0')}:00` : '-06:00';
  } catch {
    return '-06:00';
  }
}

export function toSchemaEvent(e) {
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
      address: {
        '@type': 'PostalAddress',
        ...(e.address && e.address.street ? { streetAddress: e.address.street } : {}),
        ...(e.address && e.address.city ? { addressLocality: e.address.city } : {}),
        addressRegion: 'WI',
        addressCountry: 'US',
      },
      ...(typeof e.lat === 'number' && typeof e.lng === 'number'
        ? { geo: { '@type': 'GeoCoordinates', latitude: e.lat, longitude: e.lng } } : {}),
    },
    description: `${e.barType || e.category || 'Event'} at ${e.venue || 'Dane County, WI'}`,
    url: e.url || SITE,
  };
  if (/^free$/i.test(String(e.price || '').trim())) {
    ev.offers = { '@type': 'Offer', price: 0, priceCurrency: 'USD', url: e.url || SITE };
  }
  return ev;
}

export const safeJson = obj => JSON.stringify(obj).replace(/</g, '\\u003c');


// Fetch JSON from the backend with a timeout; returns { status, data } (data null on failure).
export async function backendJson(path, ms = 4000) {
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), ms);
    const res = await fetch(`${BACKEND}${path}`, { signal: ctl.signal });
    clearTimeout(timer);
    return { status: res.status, data: res.ok ? await res.json() : null };
  } catch {
    return { status: 0, data: null };
  }
}

export const escapeAttr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
