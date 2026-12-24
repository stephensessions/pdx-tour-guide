import type { GeoJSONSource } from 'maplibre-gl';
import parts from '../data/portland-parts.json';
import shapes from '../data/region-shapes.json';
import { areas, CITY, REGION, type Area } from '../data/areas';
import type { Bounds } from './offline';
import { createMap, Marker, NavigationControl, Popup } from './map';
import type { Pin } from './pins';

const PORTLAND = '#2f9e4f';
const CLOSE = 8.7; // closer than this, the city shows as six parts. Further out, it is one shape among the other areas.
const corners = ([w, s, e, n]: Bounds): [[number, number], [number, number]] => [[w, s], [e, n]];

export function startAreaMap() {
  const box = document.getElementById('map')!;
  const get = (id: string) => document.getElementById(id)!;
  const [back, wide, find, msg, card, prompt] = ['back', 'wide', 'find', 'msg', 'card', 'prompt'].map(get);
  const section = box.dataset.section!;
  const pins: Pin[] = JSON.parse(box.dataset.pins!);
  const href = (a: Area) => `${location.pathname}#${a.slug}`;
  const say = (t: string) => { msg.textContent = t; msg.hidden = !t; };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let picked: Area | undefined;

  let map: ReturnType<typeof createMap>;
  try { map = createMap(box, { center: [-122.665, 45.545], zoom: 9.4, minZoom: 5.5 }); } catch (e) {
    // Some phones turn off the graphics maps need, such as iPhones in Lockdown Mode. Plain buttons still get people in.
    console.warn('Map:', (e as Error).message);
    get('no-map-note').textContent = "This browser can't show the map. Pick an area instead.";
    return;
  }
  find.hidden = false;
  get('no-map').remove(); // the plain list was there while the map loaded
  map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
  let trouble = false;
  map.on('idle', () => { if (trouble && map.areTilesLoaded() && navigator.onLine) { trouble = false; say(''); } });
  map.on('error', (e) => {
    console.warn('Map:', e.error?.message);
    trouble = true;
    say(navigator.onLine ? 'Part of the map did not load. The buttons still work.' : 'No signal, so the map may be blank. The buttons still work.');
  });
  const show = (b: Bounds, animate = true) => map.fitBounds(corners(b), { padding: { top: 64, bottom: card.hidden ? 34 : card.offsetHeight + 34, left: 14, right: 14 }, animate: animate && !calm });

  // Area buttons. Real links, so they work with a keyboard and a screen reader.
  const link = (text: string, label: string, url: string, at: [number, number], anchor: Area['anchor'], kind: string) => {
    const el = document.createElement('a');
    el.className = `area ${kind}`;
    el.href = url;
    el.textContent = text;
    el.setAttribute('aria-label', label);
    return new Marker({ element: el, anchor: anchor ?? 'center' }).setLngLat(at).addTo(map);
  };
  const buttons = areas.map((a) => ({ kind: a.kind, el: link(a.name, a.full, href(a), a.label, a.anchor, a.kind).getElement() }));
  // Each region's button is edged in the color of its circles.
  areas.forEach((a, i) => { if (a.pin) buttons[i].el.style.borderColor = a.pin; });
  const portland = link('Portland', 'Portland: show its six parts', location.pathname, [-122.68, 45.53], 'top', 'city').getElement();
  portland.onclick = (e) => { e.preventDefault(); show(CITY); };

  const pinMarkers = pins.map((p) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'spot';
    const color = areas.find((a) => a.slug === p.area)?.pin;
    if (color) el.style.setProperty('--spot', color); else el.classList.add('city'); // Portland's carry the city flag
    el.setAttribute('aria-label', p.name);
    const body = document.createElement('div');
    const a = Object.assign(document.createElement('a'), { href: p.href, textContent: p.name });
    a.style.fontWeight = '800';
    body.append(a, Object.assign(document.createElement('p'), { textContent: p.text }));
    if (p.also) body.append(Object.assign(document.createElement('a'), { href: p.also.href, textContent: p.also.text }));
    const marker = new Marker({ element: el }).setLngLat(p.at as [number, number]).setPopup(new Popup({ offset: 12, closeButton: false }).setDOMContent(body)).addTo(map);
    return { el, close: () => { if (marker.getPopup()?.isOpen()) marker.togglePopup(); } };
  });

  function draw() {
    const near = map.getZoom() >= CLOSE;
    buttons.forEach((b) => (b.el.hidden = !!picked || (b.kind === 'city') !== near));
    portland.hidden = !!picked || near;
    pinMarkers.forEach(({ el }) => (el.hidden = !picked));
    back.hidden = !picked;
    wide.hidden = !!picked;
    if (!picked) prompt.textContent = near ? box.dataset.prompt! : 'Tap an area to zoom in.';
    wide.textContent = near ? 'See beyond Portland' : 'Back to Portland';
    if (map.getLayer('parts')) for (const id of ['parts', 'parts-edge', 'regions', 'regions-edge', 'portland', 'portland-edge']) map.setLayoutProperty(id, 'visibility', picked ? 'none' : 'visible');
    if (map.getLayer('place-names')) map.setLayoutProperty('place-names', 'visibility', picked ? 'visible' : 'none');
  }

  map.on('load', () => {
    const data = { type: 'FeatureCollection', features: parts.features } as unknown as Parameters<GeoJSONSource['setData']>[0];
    map.addSource('parts', { type: 'geojson', data });
    map.addSource('shapes', { type: 'geojson', data: { type: 'FeatureCollection', features: shapes.features } as unknown as typeof data });
    const color = ['match', ['get', 'slug'], ...areas.flatMap((a) => [a.slug, a.color]), PORTLAND] as any;
    const city = ['==', ['get', 'slug'], 'portland'] as any;
    // Close up: six parts. Further out: Portland in one color, and every other area in its own.
    map.addLayer({ id: 'parts', type: 'fill', source: 'parts', minzoom: CLOSE, paint: { 'fill-color': color, 'fill-opacity': 0.72 } }, 'far-rivers');
    map.addLayer({ id: 'parts-edge', type: 'line', source: 'parts', minzoom: CLOSE, paint: { 'line-color': '#17483a', 'line-width': 1.5 } }, 'far-rivers');
    map.addLayer({ id: 'regions', type: 'fill', source: 'shapes', maxzoom: CLOSE, filter: ['!', city], paint: { 'fill-color': color, 'fill-opacity': 0.65 } }, 'water');
    map.addLayer({ id: 'regions-edge', type: 'line', source: 'shapes', maxzoom: CLOSE, filter: ['!', city], paint: { 'line-color': color, 'line-width': 2 } }, 'water');
    map.addLayer({ id: 'portland', type: 'fill', source: 'shapes', maxzoom: CLOSE, filter: city, paint: { 'fill-color': PORTLAND, 'fill-opacity': 0.85 } }, 'far-rivers');
    map.addLayer({ id: 'portland-edge', type: 'line', source: 'shapes', maxzoom: CLOSE, filter: city, paint: { 'line-color': '#17483a', 'line-width': 1.5 } }, 'far-rivers');
    // Tapping anywhere in a part works too, not only its button.
    for (const id of ['parts', 'regions', 'portland']) {
      map.on('click', id, (e) => {
        const slug = e.features?.[0]?.properties.slug;
        if (id === 'portland') show(CITY);
        else if (slug) go(slug);
      });
      map.on('mouseenter', id, () => (map.getCanvas().style.cursor = 'pointer'));
      map.on('mouseleave', id, () => (map.getCanvas().style.cursor = ''));
    }
    draw();
  });
  map.on('move', draw);
  wide.onclick = () => show(map.getZoom() >= CLOSE ? REGION : CITY);
  // Zooming well out of a picked area lets go of it, so the colored areas come back.
  let settled: number | undefined;
  map.on('moveend', () => { if (picked && settled === undefined) settled = map.getZoom(); });
  map.on('zoomend', () => {
    if (!picked || settled === undefined || map.getZoom() > settled - 1.3) return;
    // Step back through history where we can, so the phone's back button does not need an extra press.
    if (history.state?.pdx) { stayPut = true; history.back(); } else { history.replaceState(null, '', location.pathname); pick('stay put'); }
  });
  let stayPut = false;

  // The picked area lives in the address, so the phone's back button works.
  const go = (slug: string) => { location.hash = slug; history.replaceState({ pdx: true }, ''); };
  function pick(how: 'move' | 'jump' | 'stay put' = 'move') {
    const was = picked;
    picked = areas.find((a) => a.slug === location.hash.slice(1));
    settled = undefined;
    pinMarkers.forEach((p) => p.close());
    card.hidden = !picked;
    prompt.textContent = picked ? 'Tap a circle to read about it.' : box.dataset.prompt!;
    if (picked) {
      const n = pins.filter((p) => p.area === picked!.slug && p.kind === 'place').length;
      const h = Object.assign(document.createElement('h2'), { textContent: picked.full, tabIndex: -1 });
      const p = Object.assign(document.createElement('p'), { textContent: picked.trip ?? picked.text[0] });
      const places = Object.assign(document.createElement('a'), { href: `/places/in/${picked.slug}/`, textContent: n === 1 ? '1 place to see' : `${n} places to see` });
      const about = Object.assign(document.createElement('a'), { href: `/neighborhoods/${picked.slug}/`, textContent: picked.kind === 'city' ? 'Neighborhoods' : 'About this area' });
      if (section === 'places') { places.className = 'button'; places.textContent = n === 1 ? 'See 1 place' : `See ${n} places`; }
      if (section === 'neighborhoods') { about.className = 'button'; if (picked.kind === 'city') about.textContent = 'Read the neighborhood guide'; }
      card.replaceChildren(h, p, ...(section === 'map' ? [places, about] : section === 'places' ? [places] : [about]));
      h.focus();
    }
    box.style.setProperty('--lift', `${card.hidden ? 0 : card.offsetHeight}px`); // keeps the map credit above the card
    draw();
    if (how !== 'stay put') show(picked ? picked.view : was?.kind === 'region' ? REGION : CITY, how === 'move');
  }
  addEventListener('hashchange', () => { pick(stayPut ? 'stay put' : 'move'); stayPut = false; });
  back.onclick = () => { if (history.state?.pdx) history.back(); else location.hash = ''; };
  buttons.forEach(({ el }) => el.addEventListener('click', () => setTimeout(() => history.replaceState({ pdx: true }, ''), 0)));
  pick('jump');

  let dot: InstanceType<typeof Marker> | undefined;
  find.onclick = () => {
    if (!navigator.geolocation) return say('This browser cannot share your location.');
    say('Finding you…');
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const at: [number, number] = [coords.longitude, coords.latitude];
      if (!dot) {
        const el = Object.assign(document.createElement('div'), { className: 'me' });
        el.setAttribute('role', 'img');
        el.setAttribute('aria-label', 'You are here');
        dot = new Marker({ element: el }).setLngLat(at).addTo(map);
      } else dot.setLngLat(at);
      map.easeTo({ center: at, zoom: Math.max(map.getZoom(), 13), animate: !calm });
      say('');
    }, () => say('Location is off or unavailable. You can allow it in your browser settings.'), { enableHighAccuracy: true, timeout: 15000 });
  };
}
