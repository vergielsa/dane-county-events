const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:3001';

export async function fetchAllEvents({ page = 1, limit = 50, search = '', sort = 'date', category = 'All', from = '', to = '' } = {}) {
  try {
    const params = new URLSearchParams({ page, limit, sort });
    if (search) params.set('search', search);
    if (category && category !== 'All') params.set('category', category);
    if (from) params.set('from', from);
    if (to) params.set('to', to);

    const res = await fetch(`${BACKEND_URL}/api/events/all?${params}`);
    if (!res.ok) throw new Error(`Backend error: ${res.status}`);
    const data = await res.json();
    return {
      events: data.events || [],
      total: data.total || 0,
      page: data.page || 1,
      totalPages: data.totalPages || 1,
      pageSize: data.pageSize || 50,
    };
  } catch (err) {
    console.error('All events fetch failed:', err);
    return { events: [], total: 0, page: 1, totalPages: 1, pageSize: 50 };
  }
}

export async function fetchLocalEvents({ page = 1, limit = 50, category = 'All', search = '', sort = 'date', from = '', to = '' } = {}) {
  try {
    const params = new URLSearchParams({ page, limit, sort });
    if (category && category !== 'All') params.set('category', category);
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (search) params.set('search', search);

    const res = await fetch(`${BACKEND_URL}/api/events/submitted?${params}`);
    if (!res.ok) throw new Error(`Backend error: ${res.status}`);
    const data = await res.json();
    return {
      events: data.events || [],
      total: data.total || 0,
      page: data.page || 1,
      totalPages: data.totalPages || 1,
      pageSize: data.pageSize || 50,
    };
  } catch (err) {
    console.error('Local events fetch failed:', err);
    return { events: [], total: 0, page: 1, totalPages: 1, pageSize: 50 };
  }
}

// Bar Nights (trivia, bingo, karaoke, DJ, drag, games). Separate backend endpoint with its own on/off switch.
export async function fetchBarNightsStatus() {
  try {
    const res = await fetch(`${BACKEND_URL}/api/bar-events/status`);
    if (!res.ok) return { enabled: false, types: [] };
    const data = await res.json();
    return { enabled: !!data.enabled, types: data.types || [] };
  } catch (err) {
    return { enabled: false, types: [] };
  }
}

export async function fetchBarEvents({ page = 1, limit = 50, type = 'All', search = '', sort = 'date', from = '', to = '' } = {}) {
  try {
    const params = new URLSearchParams({ page, limit, sort });
    if (type && type !== 'All') params.set('type', type);
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (search) params.set('search', search);

    const res = await fetch(`${BACKEND_URL}/api/bar-events?${params}`);
    if (!res.ok) throw new Error(`Backend error: ${res.status}`);
    const data = await res.json();
    return {
      events: data.events || [],
      total: data.total || 0,
      page: data.page || 1,
      totalPages: data.totalPages || 1,
      pageSize: data.pageSize || 50,
    };
  } catch (err) {
    console.error('Bar Nights fetch failed:', err);
    return { events: [], total: 0, page: 1, totalPages: 1, pageSize: 50 };
  }
}

export async function submitEvent(eventData) {
  const res = await fetch(`${BACKEND_URL}/api/events/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(eventData),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Submission failed');
  return data;
}

// Map view: the current filter's events grouped by venue ({ venues:[{venue,lat,lng,address,total,events}], mapped, unmapped })
export async function fetchMapEvents({ category = 'All', type = 'All', search = '', from = '', to = '' } = {}) {
  try {
    const params = new URLSearchParams({ category });
    if (type && type !== 'All') params.set('type', type);
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (search) params.set('search', search);
    const res = await fetch(`${BACKEND_URL}/api/events/map?${params}`);
    if (!res.ok) throw new Error(`Backend error: ${res.status}`);
    const data = await res.json();
    return { venues: data.venues || [], mapped: data.mapped || 0, unmapped: data.unmapped || 0, error: null };
  } catch (err) {
    return { venues: [], mapped: 0, unmapped: 0, error: err.message };
  }
}
