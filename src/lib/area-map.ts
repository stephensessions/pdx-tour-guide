import type { GeoJSONSource } from 'maplibre-gl';
import parts from '../data/portland-parts.json';
import { areas, CITY, REGION, type Area } from '../data/areas';
import type { Bounds } from './offline';
import { createMap, Marker, NavigationControl, Popup } from './map';

interface Pin { name: string; text: string; at: [number, number]; href: string; kind: string; area: string }
const CLOSE = 8.7; // closer than this, the city shows as six parts. Further out, it is one button.
const corners = ([w, s, e, n]: Bounds): [[number, number], [number, number]] => [[w, s], [e, n]];

export function startAreaMap() {
  const box = document.getElementById('map')!;
  const get = (id: string) => document.getElementById(id)!;
  const [back, wide, find, msg, card, prompt] = ['back', 'wide', 'find', 'msg', 'card', 'prompt'].map(get);
  const to = box.dataset.to!;
  const stay = to === '#';
  const pins: Pin[] = JSON.parse(box.dataset.pins!);
  const href = (a: Area) => (stay ? `${location.pathname}#${a.slug}` : `${to}${a.slug}/`);
  const say = (t: string) => { msg.textContent = t; msg.hidden = !t; };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let picked: Area | undefined;

  let map: ReturnType<typeof createMap>;
  try { map = createMap(box, { center: [-122.665, 45.545], zoom: 9.4, minZoom: 5.5 }); } catch (e) {
    // Some phones turn off the graphics maps need, such as iPhones in Lockdown Mode. Plain buttons still get people in.
    console.warn('Map:', (e as Error).message);
    const list = Object.assign(document.createElement('nav'), { className: 'no-map' });
    list.setAttribute('aria-label', 'Areas');
    const note = Object.assign(document.createElement('p'), { textContent: "This browser can't show the map. Pick an area instead." });
    list.append(note, ...areas.map((a) => Object.assign(document.createElement('a'), { className: `area ${a.kind}`, href: `${stay ? '/places/in/' : to}${a.slug}/`, textContent: a.full })));
    box.replaceChildren(list);
    for (const el of [back, wide, find]) el.hidden = true;
    return;
  }
  map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
  map.on('error', (e) => {
    console.warn('Map:', e.error?.message);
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
  const buttons = areas.map((a) => ({ kind: a.kind, at: a.label, el: link(a.name, a.full, href(a), a.label, a.anchor, a.kind).getElement() }));
  // On the map with pins, each region's button is edged in the color of its circles.
  if (stay) areas.forEach((a, i) => { if (a.pin) buttons[i].el.style.borderColor = a.pin; });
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
    new Marker({ element: el }).setLngLat(p.at).setPopup(new Popup({ offset: 12, closeButton: false }).setDOMContent(body)).addTo(map);
    return el;
  });

  function draw() {
    const near = map.getZoom() >= CLOSE;
    buttons.forEach((b) => (b.el.hidden = !!picked || (b.kind === 'city' ? !near : near && !map.getBounds().contains(b.at))));
    portland.hidden = !!picked || near;
    pinMarkers.forEach((el) => (el.hidden = !picked));
    back.hidden = !picked;
    wide.hidden = !!picked;
    wide.textContent = near ? 'See beyond Portland' : 'Back to Portland';
    if (map.getLayer('parts')) for (const id of ['parts', 'parts-edge']) map.setLayoutProperty(id, 'visibility', picked ? 'none' : 'visible');
    if (map.getLayer('place-names')) map.setLayoutProperty('place-names', 'visibility', picked ? 'visible' : 'none');
  }

  map.on('load', () => {
    const data = { type: 'FeatureCollection', features: parts.features } as unknown as Parameters<GeoJSONSource['setData']>[0];
    map.addSource('parts', { type: 'geojson', data });
    const color = ['match', ['get', 'slug'], ...areas.filter((a) => a.color).flatMap((a) => [a.slug, a.color!]), '#cccccc'] as any;
    map.addLayer({ id: 'parts', type: 'fill', source: 'parts', paint: { 'fill-color': color, 'fill-opacity': 0.6 } }, 'far-rivers');
    map.addLayer({ id: 'parts-edge', type: 'line', source: 'parts', paint: { 'line-color': '#17483a', 'line-width': 1.5 } }, 'far-rivers');
    // Tapping anywhere in a part works too, not only its button.
    map.on('click', 'parts', (e) => {
      const slug = e.features?.[0]?.properties.slug;
      if (map.getZoom() < CLOSE) show(CITY);
      else if (slug) location.href = href(areas.find((a) => a.slug === slug)!);
    });
    map.on('mouseenter', 'parts', () => (map.getCanvas().style.cursor = 'pointer'));
    map.on('mouseleave', 'parts', () => (map.getCanvas().style.cursor = ''));
    draw();
  });
  map.on('move', draw);
  wide.onclick = () => show(map.getZoom() >= CLOSE ? REGION : CITY);
  back.onclick = () => history.back();

  // On the Portland map, the picked area lives in the address, so the phone's back button works.
  function pick(first = false) {
    const was = picked;
    picked = stay ? areas.find((a) => a.slug === location.hash.slice(1)) : undefined;
    card.hidden = !picked;
    prompt.textContent = picked ? 'Tap a circle to read about a place.' : box.dataset.prompt!;
    if (picked) {
      const n = pins.filter((p) => p.area === picked!.slug && p.kind === 'place').length;
      const h = Object.assign(document.createElement('h2'), { textContent: picked.full, tabIndex: -1 });
      const p = Object.assign(document.createElement('p'), { textContent: picked.trip ?? picked.text[0] });
      const places = Object.assign(document.createElement('a'), { href: `/places/in/${picked.slug}/`, textContent: n === 1 ? '1 place to see' : `${n} places to see` });
      const about = Object.assign(document.createElement('a'), { href: `/neighborhoods/${picked.slug}/`, textContent: picked.kind === 'city' ? 'Neighborhoods' : 'About this area' });
      card.replaceChildren(h, p, places, about);
      h.focus();
    }
    box.style.setProperty('--lift', `${card.hidden ? 0 : card.offsetHeight}px`); // keeps the map credit above the card
    draw();
    show(picked ? picked.view : was?.kind === 'region' ? REGION : CITY, !first);
  }
  addEventListener('hashchange', () => pick());
  back.onclick = () => { if (history.state?.pdx) history.back(); else location.hash = ''; };
  if (stay) buttons.forEach(({ el }) => el.addEventListener('click', () => setTimeout(() => history.replaceState({ pdx: true }, ''), 0)));
  pick(true);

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
