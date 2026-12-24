// Built from scripts/sw.template.js. Do not edit the copy in dist.
const SHELL_CACHE = 'pdx-shell-__VERSION__';
const SHELL = ["__SHELL__"];
// Downloaded walks live in caches named "pdx-walk-…". They are never cleared here.

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('pdx-shell-') && k !== SHELL_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const withTimeout = (promise, ms) =>
  Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

async function page(request) {
  // Fresh page when there is signal, saved copy when there is not.
  const saved = await caches.match(request, { ignoreSearch: true });
  try {
    const fresh = await withTimeout(fetch(request), saved ? 3000 : 15000);
    return fresh;
  } catch {
    return saved || (await caches.match('/offline/')) || Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  if (request.mode === 'navigate') event.respondWith(page(request));
  else if (url.pathname.startsWith('/_astro/')) {
    event.respondWith(caches.match(request).then((hit) => hit || fetch(request)));
  }
});
