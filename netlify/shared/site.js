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

// Performer: "Live Music: Two County Lines" → "Two County Lines"; "Trivia with KJ Niki" → "KJ Niki";
// otherwise the event title (Google accepts the act/event name).
function performerName(title) {
  const t = String(title || '').trim();
  const colon = t.match(/^(?:live music|music|concert|show)\s*[:\-–]\s*(.+)$/i);
  if (colon) return colon[1].trim();
  const withHost = t.match(/\b(?:with|featuring|feat\.?|ft\.?)\s+(.+)$/i);
  if (withHost) return withHost[1].trim();
  return t;
}

// "Free" → 0; "$15", "$10-$20", "$10 Cover at Door" → lowest number; anything else → null
function priceNumber(price) {
  const p = String(price || '').trim();
  if (/^free\b|no cover/i.test(p)) return 0;
  const m = p.match(/\$\s*(\d+(?:\.\d{1,2})?)/);
  return m ? Number(m[1]) : null;
}

// Fields Search Console asked for (Nov 28, 2026): image, endDate, organizer, performer, offers.
export function toSchemaEvent(e) {
  if (!e || !e.title || !/^\d{4}-\d{2}-\d{2}$/.test(e.date || '')) return null;
  const t = to24(e.time);
  const offset = chicagoOffset(e.date);
  let endDate = e.date;
  if (t) {
    // No end times in the source data: assume a 3-hour event (same-day cap at 23:59)
    const [h, m] = t.split(':').map(Number);
    const endMin = Math.min(h * 60 + m + 180, 23 * 60 + 59);
    endDate = `${e.date}T${String(Math.floor(endMin / 60)).padStart(2, '0')}:${String(endMin % 60).padStart(2, '0')}:00${offset}`;
  }
  const venue = e.venue || 'Dane County, WI';
  const link = e.url || SITE;
  const price = priceNumber(e.price);
  const ev = {
    '@type': 'Event',
    name: e.title,
    startDate: t ? `${e.date}T${t}:00${offset}` : e.date,
    endDate,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: {
      '@type': 'Place',
      name: venue,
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
    image: [`${SITE}/icon-512.png`],
    description: `${e.barType || e.category || 'Event'} at ${venue}`,
    url: link,
    organizer: { '@type': 'Organization', name: venue, url: link },
    performer: { '@type': 'PerformingGroup', name: performerName(e.title) },
    offers: {
      '@type': 'Offer',
      url: link,
      availability: 'https://schema.org/InStock',
      ...(price !== null ? { price, priceCurrency: 'USD' } : {}),
    },
  };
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
