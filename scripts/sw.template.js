// Built from scripts/sw.template.js. Do not edit the copy in dist.
const SHELL_CACHE = 'pdx-shell-__VERSION__';
const PAGES = 'pdx-pages'; // pages people have opened, so they can be read again without a signal
const MAP_PAGES = ['/map/', '/places/', '/neighborhoods/']; // useless without the map itself
const SHELL = ["__SHELL__"];
// Downloaded walks live in caches named "pdx-walk-…". They are never cleared here.

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('pdx-shell-') && k !== SHELL_CACHE).map((k) => caches.delete(k))))
      .then(() => caches.delete(PAGES)) // they may point at files the new version no longer has
      .then(() => self.registration.navigationPreload?.enable())
      .then(() => self.clients.claim()),
  );
});

const withTimeout = (promise, ms) =>
  Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

async function page(event) {
  const { request } = event;
  // Fresh page when there is signal, saved copy when there is not.
  const saved = await caches.match(request, { ignoreSearch: true });
  try {
    const asked = Promise.resolve(event.preloadResponse).then((early) => early || fetch(request));
    const fresh = await withTimeout(asked, saved ? 3000 : 15000);
    const { pathname } = new URL(request.url);
    if (fresh.ok && !fresh.redirected && !MAP_PAGES.includes(pathname)) {
      const copy = fresh.clone();
      event.waitUntil(caches.open(PAGES).then((c) => c.put(pathname, copy)).catch(() => {})); // a full phone is fine
    }
    return fresh;
  } catch {
    return saved || (await caches.match('/offline/')) || Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  if (request.mode === 'navigate') event.respondWith(page(event));
  else if (url.pathname.startsWith('/_astro/')) {
    event.respondWith(caches.match(request).then((hit) => hit || fetch(request)));
  }
});
