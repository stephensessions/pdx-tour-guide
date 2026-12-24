// Downloading walks, and reading map data back when there is no signal.
export const TILE_HOST = 'https://tiles.openfreemap.org';
export const TILE_MAX_ZOOM = 14; // OpenFreeMap's most detailed tiles. The map enlarges them beyond this.
const TILE_MIN_ZOOM = 10;
const FONTS = ['Noto Sans Regular', 'Noto Sans Bold', 'Noto Sans Italic'];
const FONT_RANGES = ['0-255', '256-511', '8192-8447'];

export type Bounds = [west: number, south: number, east: number, north: number];
export interface SavedWalk { slug: string; title: string; savedAt: string }

const cacheName = (slug: string) => `pdx-walk-${slug}`;
// Tile addresses change weekly when the map data is rebuilt, so saved tiles use a name that never changes.
const tileKey = (z: number, x: number, y: number) => `/saved-map/tile/${z}/${x}/${y}`;
const fontKey = (font: string, range: string) => `/saved-map/font/${encodeURIComponent(font)}/${range}`;

export function tilesFor([w, s, e, n]: Bounds): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let z = TILE_MIN_ZOOM; z <= TILE_MAX_ZOOM; z++) {
    const size = 2 ** z;
    const col = (lon: number) => Math.floor(((lon + 180) / 360) * size);
    const row = (lat: number) => {
      const r = (lat * Math.PI) / 180;
      return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * size);
    };
    for (let x = col(w); x <= col(e); x++) for (let y = row(n); y <= row(s); y++) out.push([z, x, y]);
  }
  return out;
}

let template: Promise<string> | undefined;
function tileTemplate(): Promise<string> {
  template ??= fetch(`${TILE_HOST}/planet`)
    .then((r) => { if (!r.ok) throw new Error(`Map server answered ${r.status}`); return r.json(); })
    .then((j) => j.tiles[0] as string);
  template.catch(() => { template = undefined; });
  return template;
}

async function saved(key: string): Promise<Response | undefined> {
  if (!('caches' in globalThis)) return undefined;
  return caches.match(key);
}

async function fetchTile(z: number, x: number, y: number, signal?: AbortSignal) {
  const url = (await tileTemplate()).replace('{z}', `${z}`).replace('{x}', `${x}`).replace('{y}', `${y}`);
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error(`Map tile ${z}/${x}/${y}: ${r.status}`);
  return r;
}
const fetchFont = async (font: string, range: string, signal?: AbortSignal) => {
  const r = await fetch(`${TILE_HOST}/fonts/${encodeURIComponent(font)}/${range}.pbf`, { signal });
  if (!r.ok) throw new Error(`Map lettering ${font} ${range}: ${r.status}`);
  return r;
};

/** Used by the map for every tile and font file: saved copy first, then the network. */
export async function loadMapFile(url: string, signal?: AbortSignal): Promise<ArrayBuffer> {
  const [kind, a, b, c] = url.replace('pdx://', '').split('/');
  if (kind === 'tile') {
    const [z, x, y] = [Number(a), Number(b), Number(c)];
    return ((await saved(tileKey(z, x, y))) ?? (await fetchTile(z, x, y, signal))).arrayBuffer();
  }
  const font = decodeURIComponent(a);
  return ((await saved(fontKey(font, b))) ?? (await fetchFont(font, b, signal))).arrayBuffer();
}

const LIST = 'pdx-saved-walks';
export function savedWalks(): SavedWalk[] {
  try { return JSON.parse(localStorage.getItem(LIST) ?? '[]'); } catch { return []; }
}
function writeList(list: SavedWalk[]) {
  try { localStorage.setItem(LIST, JSON.stringify(list)); } catch { /* private browsing: the download still works for now */ }
}

/** True only if the walk's files are really still on the phone. iPhones can clear them. */
export async function isWalkSaved(slug: string): Promise<boolean> {
  if (!('caches' in globalThis) || !(await caches.has(cacheName(slug)))) return false;
  return !!(await (await caches.open(cacheName(slug))).match('/saved-map/complete'));
}

export async function downloadWalk(
  walk: { slug: string; title: string; bounds: Bounds },
  onProgress: (done: number, total: number) => void,
): Promise<void> {
  if (!('caches' in globalThis)) throw new Error('This browser cannot save walks.');
  navigator.storage?.persist?.().catch(() => false);
  const files: string[] = await fetch('/offline-files.json').then((r) => { if (!r.ok) throw new Error('App files missing'); return r.json(); });
  await caches.delete(cacheName(walk.slug));
  const cache = await caches.open(cacheName(walk.slug));

  const jobs: (() => Promise<void>)[] = [
    ...[`/walks/${walk.slug}/`, '/walks/', ...files].map((path) => async () => {
      const r = await fetch(path);
      if (!r.ok) throw new Error(`${path}: ${r.status}`);
      await cache.put(path, r);
    }),
    ...tilesFor(walk.bounds).map(([z, x, y]) => async () => cache.put(tileKey(z, x, y), await fetchTile(z, x, y))),
    ...FONTS.flatMap((f) => FONT_RANGES.map((r) => async () => cache.put(fontKey(f, r), await fetchFont(f, r)))),
  ];

  const total = jobs.length;
  let done = 0;
  const next = async (): Promise<void> => {
    const job = jobs.shift();
    if (!job) return;
    await job();
    onProgress(++done, total);
    return next();
  };
  try {
    await Promise.all(Array.from({ length: 6 }, next));
    await cache.put('/saved-map/complete', new Response('yes'));
  } catch (e) {
    jobs.length = 0;
    await caches.delete(cacheName(walk.slug));
    throw e;
  }
  writeList([...savedWalks().filter((w) => w.slug !== walk.slug), { slug: walk.slug, title: walk.title, savedAt: new Date().toISOString() }]);
}

export async function removeWalk(slug: string): Promise<void> {
  await caches.delete(cacheName(slug));
  writeList(savedWalks().filter((w) => w.slug !== slug));
}
