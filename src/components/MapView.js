// Map view (added Nov 27, 2026): one pin per venue for whatever the list is currently filtered to.
// Leaflet + OpenStreetMap tiles (free, no API key). Loaded only when someone opens the map, so the list page
// doesn't download it. Pin positions come from the backend's venue-locations.json.
import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { fetchMapEvents } from '../api/localApi';

const DANE_COUNTY_CENTER = [43.0731, -89.4012];
const POPUP_LIMIT = 8;

function fmtDate(date) {
  if (!date) return '';
  return new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

// Popup built as DOM nodes (no HTML strings), so titles from scraped sites can't inject markup.
function buildPopup(v, onShowVenue) {
  const root = document.createElement('div');
  root.className = 'map-popup';
  const h = document.createElement('div');
  h.className = 'map-popup-venue';
  h.textContent = v.venue;
  root.appendChild(h);
  if (v.address && (v.address.street || v.address.city)) {
    const a = document.createElement('div');
    a.className = 'map-popup-addr';
    a.textContent = [v.address.street, v.address.city].filter(Boolean).join(', ');
    root.appendChild(a);
  }
  const ul = document.createElement('ul');
  ul.className = 'map-popup-list';
  for (const e of v.events.slice(0, POPUP_LIMIT)) {
    const li = document.createElement('li');
    const when = document.createElement('span');
    when.className = 'map-popup-when';
    when.textContent = `${fmtDate(e.date)}${e.time && e.time !== 'TBA' ? ` · ${e.time}` : ''}`;
    li.appendChild(when);
    const t = document.createElement(e.url ? 'a' : 'span');
    t.className = 'map-popup-title';
    t.textContent = e.title;
    if (e.url) { t.href = e.url; t.target = '_blank'; t.rel = 'noopener noreferrer'; }
    li.appendChild(t);
    ul.appendChild(li);
  }
  root.appendChild(ul);
  const more = v.total - Math.min(v.events.length, POPUP_LIMIT);
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'map-popup-more';
  btn.textContent = more > 0 ? `+ ${more} more — show all in list` : 'Show in list';
  btn.addEventListener('click', () => onShowVenue(v.venue));
  root.appendChild(btn);
  return root;
}

function MapView({ category, type, search, date, onShowVenue }) {
  const elRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const showVenueRef = useRef(onShowVenue);
  showVenueRef.current = onShowVenue;
  const [state, setState] = useState({ loading: true, venues: [], mapped: 0, unmapped: 0, error: null });

  // Create the map once
  useEffect(() => {
    const map = L.map(elRef.current, { scrollWheelZoom: false, zoomControl: true }).setView(DANE_COUNTY_CENTER, 11);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
    }).addTo(map);
    map.on('focus', () => map.scrollWheelZoom.enable());
    map.on('blur', () => map.scrollWheelZoom.disable());
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => { map.remove(); mapRef.current = null; };
  }, []);

  // Load pins for the current filters
  useEffect(() => {
    let cancelled = false;
    setState(s => ({ ...s, loading: true }));
    fetchMapEvents({ category, type, search, from: date, to: date }).then(r => {
      if (!cancelled) setState({ loading: false, ...r });
    });
    return () => { cancelled = true; };
  }, [category, type, search, date]);

  // Draw pins
  useEffect(() => {
    const map = mapRef.current, layer = layerRef.current;
    if (!map || !layer || state.loading) return;
    layer.clearLayers();
    const pts = [];
    for (const v of state.venues) {
      const r = Math.min(7 + Math.sqrt(v.total) * 1.6, 18);
      const m = L.circleMarker([v.lat, v.lng], {
        radius: r, color: '#1a1814', weight: 1.5, fillColor: '#c8a96e', fillOpacity: 0.9,
      });
      m.bindTooltip(`${v.venue} · ${v.total} event${v.total === 1 ? '' : 's'}`, { direction: 'top', offset: [0, -r] });
      m.bindPopup(() => buildPopup(v, name => { map.closePopup(); showVenueRef.current(name); }), { maxWidth: 280, minWidth: 220 });
      m.addTo(layer);
      pts.push([v.lat, v.lng]);
    }
    if (pts.length === 1) map.setView(pts[0], 14);
    else if (pts.length > 1) map.fitBounds(pts, { padding: [30, 30], maxZoom: 14 });
    setTimeout(() => map.invalidateSize(), 0);
  }, [state]);

  const venueCount = state.venues.length;
  return (
    <div className="map-wrap">
      <div ref={elRef} className="map-canvas" aria-label="Map of events" />
      <p className="map-note">
        {state.loading ? 'Loading map…'
          : state.error ? 'Could not load the map right now.'
          : venueCount === 0 ? 'No events with a mapped location for these filters.'
          : <>
              <strong>{state.mapped}</strong> event{state.mapped === 1 ? '' : 's'} at <strong>{venueCount}</strong> venue{venueCount === 1 ? '' : 's'}
              {state.unmapped > 0 && <> · {state.unmapped} without a mapped location (see list)</>}
              {' '}· tap a pin for details
            </>}
      </p>
    </div>
  );
}

export default MapView;
