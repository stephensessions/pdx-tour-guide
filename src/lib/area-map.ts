import type { GeoJSONSource } from 'maplibre-gl';
import parts from '../data/portland-parts.json';
import shapes from '../data/region-shapes.json';
import { areas, CITY, REGION, type Area } from '../data/areas';
import type { Bounds } from './offline';
import { inside, toEdge, type LngLat } from './geo';
import { createMap, Marker, NavigationControl, Popup } from './map';
import type { Pin } from './pins';
import { found } from './surprise';

const PORTLAND = '#2f9e4f';
const CLOSE = 8.7; // closer than this, the city shows as six parts. Further out, it is one shape among the other areas.
const around = (pins: Pin[], start: Bounds = [180, 90, -180, -90]) => pins.reduce<Bounds>(([w, s, e, n], { at: [x, y] }) => [Math.min(w, x), Math.min(s, y), Math.max(e, x), Math.max(n, y)], start);
const corners = ([w, s, e, n]: Bounds): [[number, number], [number, number]] => [[w, s], [e, n]];

const small = (p: Pin) => p.kind === 'bubbler' || p.kind === 'loo';

/** What each choice in Layers shows. */
const LAYERS: Record<string, { kinds: Pin['kind'][]; name: string }> = {
  sights: { kinds: ['place', 'walk'], name: 'sights and walks' }, restaurants: { kinds: ['restaurant'], name: 'restaurants' },
  bubblers: { kinds: ['bubbler'], name: 'Benson Bubblers' }, loos: { kinds: ['loo'], name: 'Portland Loos' },
};
const inCity = new Set(areas.filter((a) => a.kind === 'city').map((a) => a.slug));

export function startAreaMap() {
  const box = document.getElementById('map')!;
  const get = (id: string) => document.getElementById(id)!;
  const [back, wide, find, msg, card, prompt] = ['back', 'wide', 'find', 'msg', 'card', 'prompt'].map(get);
  const section = box.dataset.section!;
  const pins: Pin[] = JSON.parse(box.dataset.pins!);
  const counts: Record<string, number> = JSON.parse(box.dataset.counts!);
  const eats: Record<string, number> = JSON.parse(box.dataset.eats!);
  const hundred = section === 'map' && found();
  if (hundred) pins.push(hundred);
  const href = (a: Area) => `${location.pathname}#${a.slug}`;
  const say = (t: string) => { msg.textContent = t; msg.hidden = !t; };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let picked: Area | undefined;
  let layers: string[] = []; // when any are on, the map shows only those, all over Portland
  const wanted = () => new Set(layers.flatMap((l) => LAYERS[l].kinds));
  const visible = () => {
    if (!layers.length) return pins.filter((p) => p.area === picked?.slug);
    const want = wanted();
    return pins.filter((p) => inCity.has(p.area) && (p.kinds ?? [p.kind]).some((k) => want.has(k as Pin['kind'])));
  };
  /** A circle that holds a sight and a restaurant looks like the one that was asked for. */
  const look = (p: Pin) => { const want = wanted(); return !want.size || want.has(p.kind) ? p.kind : p.kinds!.find((k) => want.has(k as Pin['kind']))!; };

  let map: ReturnType<typeof createMap>;
  try { map = createMap(box, { center: [-122.665, 45.545], zoom: 9.4, minZoom: 5.5 }); } catch (e) {
    // Some phones turn off the graphics maps need, such as iPhones in Lockdown Mode. Plain buttons still get people in.
    console.warn('Map:', (e as Error).message);
    get('no-map-note').textContent = "This browser can't show the map. Pick an area instead.";
    return;
  }
  find.hidden = false;
  const chooser = document.getElementById('layers');
  if (chooser) chooser.hidden = false;
  get('no-map').remove(); // the plain list was there while the map loaded
  map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
  let trouble = false;
  map.on('idle', () => { if (trouble && map.areTilesLoaded() && navigator.onLine) { trouble = false; say(''); } });
  map.on('error', (e) => {
    console.warn('Map:', e.error?.message);
    trouble = true;
    say(navigator.onLine ? 'Part of the map did not load. The buttons still work.' : 'No signal, so the map may be blank. The buttons still work.');
  });
  const show = (b: Bounds, animate = true) => map.fitBounds(corners(b), { padding: { top: 64, bottom: card.hidden ? 34 : card.offsetHeight + 34, left: 22, right: 22 }, animate: animate && !calm });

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

  // There are hundreds of places, so circles are made only for the area someone picks.
  let pinMarkers: { close: () => void; remove: () => void }[] = [];
  const single = (p: Pin) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'spot';
    const color = areas.find((a) => a.slug === p.area)?.pin;
    if (['restaurant', 'bubbler', 'loo'].includes(look(p))) el.classList.add('icon', look(p));
    else if (color) el.style.setProperty('--spot', color); else el.classList.add('city'); // Portland's carry the city flag
    el.setAttribute('aria-label', p.name);
    const body = document.createElement('div');
    const a = Object.assign(document.createElement(small(p) ? 'strong' : 'a'), { href: p.href, textContent: p.name });
    a.style.fontWeight = '800';
    body.append(a, Object.assign(document.createElement('p'), { textContent: p.text }));
    if (small(p)) body.append(
      Object.assign(document.createElement('a'), { href: `https://www.google.com/maps/dir/?api=1&destination=${p.at[1]},${p.at[0]}&travelmode=walking`, textContent: 'Get directions' }),
      Object.assign(document.createElement('a'), { href: p.href, textContent: p.kind === 'loo' ? 'About Portland Loos' : 'The story of the Benson Bubblers' }));
    for (const x of p.also ?? []) body.append(Object.assign(document.createElement('a'), { href: x.href, textContent: x.text }));
    const marker = new Marker({ element: el }).setLngLat(p.at as [number, number]).setPopup(new Popup({ offset: 12, closeButton: false }).setDOMContent(body)).addTo(map);
    return { close: () => { if (marker.getPopup()?.isOpen()) marker.togglePopup(); }, remove: () => { marker.remove(); } };
  };

  // Circles that would cover each other become one circle with a number. Tapping it zooms in until they come apart.
  const crowd = (group: Pin[], at: [number, number]) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'crowd';
    el.textContent = `${group.length}`;
    const only = Object.keys(LAYERS).find((l) => group.every((p) => LAYERS[l].kinds.includes(look(p) as Pin['kind'])));
    if (only) el.classList.add(only);
    el.style.setProperty('--spot', areas.find((a) => a.slug === group[0].area)?.pin ?? '#046a38');
    el.setAttribute('aria-label', `${group.length} places close together: ${group.map((p) => p.name).join(', ')}. Zoom in.`);
    const [w, s, e, n] = around(group);
    el.onclick = () => map.fitBounds([[w, s], [e, n]], { padding: { top: 90, bottom: card.offsetHeight + 60, left: 50, right: 50 }, maxZoom: Math.min(18, map.getZoom() + 4), animate: !calm });
    const marker = new Marker({ element: el }).setLngLat(at).addTo(map);
    return { close: () => {}, remove: () => { marker.remove(); } };
  };
  let shown = '';
  function mark() {
    const all = visible();
    const groups = all.filter((p) => layers.length || !small(p)).map((p) => ({ ...map.project(p.at as [number, number]), pins: [p] }));
    // Join the closest two until no two circles touch. A joined circle sits in the middle of its places.
    for (;;) {
      let best = 30, a = 0, b = 0;
      for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) { const d = Math.hypot(groups[i].x - groups[j].x, groups[i].y - groups[j].y); if (d < best) [best, a, b] = [d, i, j]; }
      if (best === 30) break;
      const [g, h] = [groups[a], groups[b]], n = g.pins.length, m = h.pins.length;
      groups[a] = { x: (g.x * n + h.x * m) / (n + m), y: (g.y * n + h.y * m) / (n + m), pins: [...g.pins, ...h.pins] };
      groups.splice(b, 1);
    }
    // In an area, bubblers and Loos never join a numbered circle. Each shows once there's room for it, so zooming in brings out more.
    const taken = groups.map(({ x, y, pins: { length } }) => ({ x, y, room: length > 1 ? 32 : 28 }));
    for (const p of layers.length ? [] : all) {
      if (!small(p)) continue;
      const { x, y } = map.project(p.at as [number, number]);
      if (taken.some((t) => Math.hypot(t.x - x, t.y - y) < t.room)) continue;
      taken.push({ x, y, room: 26 });
      groups.push({ x, y, pins: [p] } as (typeof groups)[number]);
    }
    const now = groups.map((g) => g.pins.map((p) => p.name).join()).join('|');
    if (now === shown) return; // nothing joined or came apart, so leave any open pop-up alone
    shown = now;
    pinMarkers.forEach((p) => { p.close(); p.remove(); });
    pinMarkers = groups.map((g) => (g.pins.length > 1 ? crowd(g.pins, map.unproject([g.x, g.y]).toArray() as [number, number]) : single(g.pins[0])));
  }

  function draw() {
    const near = map.getZoom() >= CLOSE;
    const busy = !!picked || layers.length > 0;
    buttons.forEach((b) => (b.el.hidden = busy || (b.kind === 'city') !== near));
    portland.hidden = busy || near;
    back.hidden = !busy;
    if (chooser) chooser.hidden = !busy && !near; // layers are for Portland, and zoomed out the button would cover an area
    wide.hidden = busy;
    if (!busy) prompt.textContent = near ? box.dataset.prompt! : 'Tap an area to zoom in.';
    wide.textContent = near ? 'See beyond Portland' : 'Back to Portland';
    if (map.getLayer('parts')) for (const id of ['parts', 'parts-edge', 'regions', 'regions-edge', 'portland', 'portland-edge']) map.setLayoutProperty(id, 'visibility', busy ? 'none' : 'visible');
    if (map.getLayer('place-names')) map.setLayoutProperty('place-names', 'visibility', busy ? 'visible' : 'none');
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
  map.on('moveend', mark);
  wide.onclick = () => show(map.getZoom() >= CLOSE ? REGION : CITY);
  // Zooming well out of a picked area lets go of it, so the colored areas come back.
  let settled: number | undefined;
  map.on('moveend', () => { if (picked && settled === undefined) settled = map.getZoom(); });
  map.on('zoomend', () => {
    if (!picked || settled === undefined || map.getZoom() > settled - 0.9) return;
    // Step back through history where we can, so the phone's back button does not need an extra press.
    if (history.state?.pdx) { stayPut = true; history.back(); } else { history.replaceState(null, '', location.pathname); pick('stay put'); }
  });
  // Moving the map into another part of the city switches to that part, and says so (Stephen, 2026-12-27).
  const nowIn = get('now-in');
  let next = '', waiting: ReturnType<typeof setTimeout> | undefined, fading: ReturnType<typeof setTimeout> | undefined;
  const middle = () => { const { x, y } = map.project(map.getCenter()); const p = map.unproject([x, y - card.offsetHeight / 2]); return [p.lng, p.lat] as LngLat; };
  /** The part under the middle of the map, or the nearest one when that is outside the city. */
  const partHere = () => {
    const at = middle(), far = parts.features.map((f) => { const ring = f.geometry.coordinates[0] as LngLat[]; return inside(at, ring) ? 0 : toEdge(at, ring); });
    return parts.features[far.indexOf(Math.min(...far))].properties.slug;
  };
  const drift = () => {
    waiting = undefined;
    const slug = partHere();
    if (!picked || slug === picked.slug) return;
    const from = settled; // zooming out still lets go at the same point
    history.replaceState(history.state, '', `#${slug}`);
    pick('drift');
    settled = from;
    nowIn.textContent = picked!.full.replace(/^(North|South)(east|west) /, (_, a, b) => `${a[0]}${b[0].toUpperCase()} `);
    nowIn.classList.add('on');
    clearTimeout(fading);
    fading = setTimeout(() => nowIn.classList.remove('on'), 1600);
  };
  // A hard flick can throw the map far past the city, where there is nothing to see. It eases back.
  let byHand = false;
  map.on('moveend', () => {
    if (!byHand) return;
    byHand = false;
    if (picked?.kind !== 'city') return;
    const [x, y] = middle(), [w, s, east, n] = CITY, to: LngLat = [Math.max(w, Math.min(east, x)), Math.max(s, Math.min(n, y))];
    if (to[0] !== x || to[1] !== y) setTimeout(() => map.easeTo({ center: to, offset: [0, -card.offsetHeight / 2], animate: !calm }, { here: true }), 0);
  });
  map.on('move', (e) => {
    // Only when a person moves the map, or asks where they are. Not while it flies to something they tapped.
    if (e.originalEvent) byHand = true;
    if (picked?.kind !== 'city' || !(e.originalEvent || (e as { here?: boolean }).here)) return;
    const slug = partHere();
    if (slug === picked.slug) { clearTimeout(waiting); waiting = undefined; next = ''; }
    else if (slug !== next || !waiting) { clearTimeout(waiting); next = slug; waiting = setTimeout(drift, 120); } // a moment's wait, so clipping a corner does not flicker
  });
  let stayPut = false;
  const boxes = [...(chooser?.querySelectorAll('input') ?? [])];

  // The picked area lives in the address, so the phone's back button works.
  const go = (slug: string) => { location.hash = slug; history.replaceState({ pdx: true }, ''); };
  function pick(how: 'move' | 'jump' | 'stay put' | 'drift' = 'move') {
    const was = picked;
    picked = areas.find((a) => a.slug === location.hash.slice(1));
    layers = chooser ? (location.hash.match(/^#show=([a-z,]+)$/)?.[1].split(',') ?? []).filter((l) => Object.hasOwn(LAYERS, l)) : [];
    settled = undefined;
    pinMarkers.forEach((p) => { p.close(); p.remove(); });
    pinMarkers = []; shown = '';
    card.hidden = !picked;
    prompt.textContent = picked ? section === 'map' && picked.kind === 'city' ? 'Blue is food, copper is free drinking water, silver is a free toilet. Zoom in to see more.' : 'Tap a circle to read about it.' : box.dataset.prompt!;
    if (layers.length) prompt.textContent = `Showing ${new Intl.ListFormat('en').format(layers.map((l) => LAYERS[l].name))}. Tap a circle to read about it.`;
    boxes.forEach((b) => (b.checked = layers.includes(b.value)));
    chooser?.querySelector('#layers-open')!.classList.toggle('on', layers.length > 0);
    if (picked) {
      const n = counts[picked.slug] ?? 0;
      const h = Object.assign(document.createElement('h2'), { textContent: picked.full, tabIndex: -1 });
      const p = Object.assign(document.createElement('p'), { textContent: picked.kind === 'city' ? picked.text[0] : picked.trip ?? picked.text[0] });
      const places = Object.assign(document.createElement('a'), { href: `/places/in/${picked.slug}/`, textContent: n === 1 ? '1 place to see' : `${n} places to see` });
      const about = Object.assign(document.createElement('a'), { href: `/neighborhoods/${picked.slug}/`, textContent: picked.kind === 'city' ? 'Neighborhoods' : 'About this area' });
      if (section === 'places') { places.className = 'button'; places.textContent = n === 1 ? 'See 1 place' : `See ${n} places`; }
      const eat = eats[picked.slug] ? [Object.assign(document.createElement('a'), { href: `/restaurants/?part=${picked.slug}`, textContent: eats[picked.slug] === 1 ? '1 place to eat' : `${eats[picked.slug]} places to eat` })] : [];
      card.replaceChildren(h, p, ...(section === 'map' ? [places, ...eat, about] : [places]));
      if (how !== 'drift') h.focus();
    }
    box.parentElement!.style.setProperty('--lift', `${card.hidden ? 0 : card.offsetHeight}px`); // keeps the map credit above the card
    draw();
    const all = around(visible().filter((p) => layers.length || !small(p)), picked?.view);
    if (how === 'move' || how === 'jump') show(picked || layers.length ? all : was?.kind === 'region' ? REGION : CITY, how === 'move');
    mark();
  }
  addEventListener('hashchange', () => { pick(stayPut ? 'stay put' : 'move'); stayPut = false; });
  back.onclick = () => leave();
  buttons.forEach(({ el }) => el.addEventListener('click', () => setTimeout(() => history.replaceState({ pdx: true }, ''), 0)));
  const list = document.getElementById('layer-list'), opener = document.getElementById('layers-open');
  const open = (yes: boolean) => { if (!list || !opener) return; list.hidden = !yes; opener.setAttribute('aria-expanded', `${yes}`); };
  const leave = () => { if (history.state?.pdx) history.back(); else location.hash = ''; };
  opener?.addEventListener('click', () => open(!!list!.hidden));
  document.getElementById('layers-done')?.addEventListener('click', () => { open(false); opener!.focus(); });
  document.getElementById('layers-clear')?.addEventListener('click', () => { open(false); opener!.focus(); if (layers.length) leave(); });
  chooser?.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !list!.hidden) { open(false); opener!.focus(); } });
  map.on('click', () => open(false));
  boxes.forEach((b) => b.addEventListener('change', () => {
    const on = boxes.filter((x) => x.checked).map((x) => x.value).join();
    if (!on) return leave();
    // The first choice is a new step for the phone's back button. Later ones, or leaving an area, replace the current step.
    if (!picked && !layers.length) return go(`show=${on}`);
    history.replaceState(history.state, '', `#show=${on}`);
    pick('move');
  }));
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
      map.easeTo({ center: at, zoom: Math.max(map.getZoom(), 13), animate: !calm }, { here: true });
      say('');
    }, () => say('Location is off or unavailable. You can allow it in your browser settings.'), { enableHighAccuracy: true, timeout: 15000 });
  };
}
