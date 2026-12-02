import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { inr, priceSuffix } from '../lib/util';
import { hasCoords, mapsLink } from './ui';
import { useT } from '../i18n';

// Loads the Google Maps JavaScript API once. Needs a browser key (GOOGLE_MAPS_API_KEY on the server).
let loader = null;
function loadMaps(key) {
  if (window.google?.maps?.Map) return Promise.resolve(window.google.maps);
  if (loader) return loader;
  loader = new Promise((resolve, reject) => {
    window.__tvMapsReady = () => resolve(window.google.maps);
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&callback=__tvMapsReady&loading=async`;
    s.async = true;
    s.onerror = () => { loader = null; reject(new Error('Google Maps could not be loaded')); };
    document.head.appendChild(s);
  });
  return loader;
}
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * Map of the current search results: one pin per matching listing that has coordinates.
 * Listings without a pin are listed underneath with an "Open in Google Maps" link for their address.
 */
export default function ResultsMap({ pins, mapsKey }) {
  const t = useT();
  const box = useRef(null);
  const [state, setState] = useState('loading');
  const located = pins.filter((p) => hasCoords(p.lat, p.lng));
  const unlocated = pins.filter((p) => !hasCoords(p.lat, p.lng));
  const sig = located.map((p) => p.id).join(',');

  useEffect(() => {
    let on = true;
    const markers = [];
    if (!located.length) { setState('empty'); return undefined; }
    setState('loading');
    loadMaps(mapsKey).then((g) => {
      if (!on || !box.current) return;
      const map = new g.Map(box.current, { mapTypeControl: false, streetViewControl: false, fullscreenControl: true, gestureHandling: 'cooperative' });
      const bounds = new g.LatLngBounds();
      const info = new g.InfoWindow();
      for (const p of located) {
        const pos = { lat: Number(p.lat), lng: Number(p.lng) };
        const m = new g.Marker({ position: pos, map, title: p.title });
        m.addListener('click', () => {
          info.setContent(`<div style="max-width:220px;font:14px system-ui"><b>${esc(p.title)}</b><br>${esc(p.areaName)}, ${esc(p.city)}<br>${esc(inr(p.price))} ${esc(priceSuffix(p))}<br><a href="/property/${encodeURIComponent(p.slug)}>${esc(t('View listing'))}</a></div>`);
          info.open({ map, anchor: m });
        });
        markers.push(m);
        bounds.extend(pos);
      }
      if (located.length === 1) { map.setCenter(bounds.getCenter()); map.setZoom(14); } else map.fitBounds(bounds, 48);
      window.__tvResultsMap = { pins: located.map((p) => p.id) }; // lets automated checks see what is pinned
      setState('ready');
    }).catch(() => on && setState('error'));
    return () => { on = false; markers.forEach((m) => m.setMap(null)); };
  }, [sig, mapsKey]); // eslint-disable-line

  return (
    <div data-testid="results-map">
      {located.length > 0 && (
        <div className="relative overflow-hidden rounded-3xl border border-forest-900/10 bg-paper">
          <div ref={box} className="h-[28rem] w-full" aria-label={`Map of ${located.length} listings`} role="region" />
          {state !== 'ready' && <div className="absolute inset-0 grid place-items-center bg-paper/90 p-6 text-center text-sm text-ink/65">{state === 'error' ? t('The map could not be loaded. Use the links below to open each listing in Google Maps.') : t('Loading map…')}</div>}
        </div>
      )}
      <p className="mt-3 text-sm text-ink/60" data-testid="results-map-summary">{t(pins.length === 1 ? '{a} of {b} listing has a map pin.' : '{a} of {b} listings have a map pin.', { a: located.length, b: pins.length })}</p>
      {(unlocated.length > 0 || state === 'error') && (
        <ul className="mt-3 divide-y divide-forest-900/10 rounded-2xl bg-white px-4 shadow-soft">
          {(state === 'error' ? pins : unlocated).map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <Link to={`/property/${p.slug}`} className="min-w-0 font-semibold hover:text-forest-600">{p.title}<span className="block text-xs font-normal text-ink/55">{p.areaName}, {p.city}{!hasCoords(p.lat, p.lng) ? ` · ${t('no map pin yet')}` : ''}</span></Link>
              <a className="inline-flex items-center gap-1 text-forest-700 underline" href={mapsLink(p.lat, p.lng, `${p.areaName}, ${p.city}`)} target="_blank" rel="noopener noreferrer"><MapPin size={14} />{t('Open in Google Maps')}</a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
