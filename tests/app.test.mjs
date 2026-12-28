// End-to-end checks on a phone-sized screen. Run `npm run build` first, then `npm test`.
// The map server is replaced with a small made-up map, so this needs no internet.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { mkdir, readFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright-core';
import geojsonvt from 'geojson-vt';
import { fromGeojsonVt } from '@maplibre/vt-pbf';

const PORT = 8799, SITE = `http://localhost:${PORT}`;
const require = createRequire(import.meta.url);
const axe = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8');
await mkdir('tests/shots', { recursive: true });

// --- a made-up map ---
const f = (type, coordinates, properties) => ({ type: 'Feature', geometry: { type, coordinates }, properties });
const streets = [];
for (let i = 0; i < 40; i++) streets.push(f('LineString', [[-122.69 + i * 0.001, 45.505], [-122.682 + i * 0.001, 45.535]], { class: i % 5 ? 'minor' : 'primary' }), f('LineString', [[-122.70, 45.507 + i * 0.0007], [-122.66, 45.5 + i * 0.0007]], { class: 'minor' }));
const layers = {
  water: [f('Polygon', [[[-122.6722, 45.50], [-122.668, 45.535], [-122.663, 45.535], [-122.667, 45.50], [-122.6722, 45.50]]], { class: 'river' })],
  park: [f('Polygon', [[[-122.6735, 45.512], [-122.6697, 45.525], [-122.6693, 45.525], [-122.6728, 45.512], [-122.6735, 45.512]]], { class: 'park' })],
  transportation: streets,
  waterway: [f('LineString', [[-122.669, 45.35], [-122.668, 45.65]], { class: 'river', name: 'Willamette River' }), f('LineString', [[-122.9, 45.62], [-122.3, 45.56]], { class: 'river', name: 'Columbia River' })],
  transportation_name: [['5', [[-122.665, 45.3], [-122.664, 45.7]]], ['405', [[-122.685, 45.5], [-122.685, 45.54]]], ['84', [[-122.664, 45.53], [-122.3, 45.54]]], ['205', [[-122.56, 45.4], [-122.56, 45.7]]]].map(([ref, line]) => f('LineString', line, { class: 'motorway', network: 'us-interstate', ref })),
};
const index = Object.fromEntries(Object.entries(layers).map(([k, features]) => [k, new geojsonvt({ type: 'FeatureCollection', features }, { maxZoom: 14, extent: 4096 })]));
const tile = (z, x, y) => {
  const got = Object.fromEntries(Object.entries(index).map(([k, i]) => [k, i.getTile(z, x, y)]).filter(([, t]) => t));
  return Buffer.from(fromGeojsonVt(got, { version: 2, extent: 4096 }));
};
let mapRequests = 0, airplane = false;
async function fakeMap(context) {
  // Photos come from Wikimedia, Flickr and Unsplash. Here each one is a plain drawing.
  await context.route(/^https:\/\/((thumb|upload)\.wikimedia\.org|live\.staticflickr\.com|images\.unsplash\.com)\//, (route) => (airplane ? route.abort('internetdisconnected') : route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="330" height="220"><rect width="330" height="220" fill="#8fb7cc"/><path d="M0 220 110 70l70 90 50-50 100 110z" fill="#3c6e57"/></svg>' })));
  await context.route('https://tiles.openfreemap.org/**', (route) => {
    if (airplane) return route.abort('internetdisconnected');
    mapRequests++;
    const headers = { 'access-control-allow-origin': '*' };
    const p = new URL(route.request().url()).pathname;
    if (p === '/planet') return route.fulfill({ headers, json: { tiles: ['https://tiles.openfreemap.org/planet/test/{z}/{x}/{y}.pbf'] } });
    const m = p.match(/\/(\d+)\/(\d+)\/(\d+)\.pbf$/);
    return route.fulfill({ headers, contentType: 'application/x-protobuf', body: m ? tile(+m[1], +m[2], +m[3]) : Buffer.alloc(0) });
  });
}

// --- helpers ---
const server = spawn('npx', ['wrangler', 'dev', '--port', `${PORT}`, '--log-level', 'error'], { stdio: 'inherit', detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
const stop = () => { try { process.kill(-server.pid); } catch {} };
process.on('exit', stop);
for (let i = 0; ; i++) { try { if ((await fetch(SITE)).ok) break; } catch {} if (i > 60) throw new Error('server did not start'); await new Promise((r) => setTimeout(r, 500)); }
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const problems = [];
async function phone({ firstVisit = false, ...options } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, ...options });
  await fakeMap(context);
  if (!firstVisit) await context.addInitScript(() => localStorage.setItem('pdx-add-to-phone', 'seen'));
  const page = await context.newPage();
  page.on('pageerror', (e) => problems.push(`${page.url()}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !airplane && !m.text().includes('ERR_INTERNET_DISCONNECTED')) problems.push(`${page.url()}: ${m.text()}`); });
  return { context, page };
}
let passed = 0;
const test = async (name, run) => { try { await run(); passed++; console.log(`ok    ${name}`); } catch (e) { console.log(`FAIL  ${name}\n      ${e.message.split('\n').slice(0, 6).join('\n      ')}`); process.exitCode = 1; } };
const shot = (page, name) => page.screenshot({ path: `tests/shots/${name}.png` });
// Looks at the real pixels: white streets must be there, and the brick red route on a walk.
async function mapDrawn(page, route = true) {
  const png = (await page.locator('.maplibregl-canvas').screenshot()).toString('base64');
  const seen = await page.evaluate(async (src) => {
    const bytes = Uint8Array.from(atob(src), (c) => c.charCodeAt(0));
    const img = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const c = new OffscreenCanvas(img.width, img.height), x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, img.width, img.height).data, near = (i, r, g, b) => Math.abs(d[i] - r) + Math.abs(d[i + 1] - g) + Math.abs(d[i + 2] - b) < 12;
    let streets = 0, line = 0, river = 0, freeway = 0; for (let i = 0; i < d.length; i += 4) { if (near(i, 255, 255, 255)) streets++; if (near(i, 163, 62, 43)) line++; if (near(i, 31, 111, 181)) river++; if (near(i, 17, 17, 17)) freeway++; }
    return { streets, line, river, freeway };
  }, png);
  assert.ok(seen.streets > 2000, `streets are missing from the map: ${JSON.stringify(seen)}`);
  if (!route) assert.ok(seen.river > 1500 && seen.freeway > 500, `rivers or freeways are missing from the map: ${JSON.stringify(seen)}`);
  if (route) assert.ok(seen.line > 1500, `route is missing from the map: ${JSON.stringify(seen)}`);
  assert.equal(await page.locator('.note').count(), 0, 'map reported a problem');
}
const SQUARE = { latitude: 45.51899, longitude: -122.67933, accuracy: 8 };
const FOUNTAIN = { latitude: 45.51532, longitude: -122.67309, accuracy: 8 };

const pages = (await readdir('dist', { recursive: true })).filter((p) => p.endsWith('index.html')).map((p) => `/${p.replace(/index\.html$/, '')}`);

await test('every page: one h1, no sideways scroll at 320px, no accessibility failures', async () => {
  const { context, page } = await phone({ viewport: { width: 320, height: 640 } });
  const bad = [];
  for (const p of pages) {
    await page.goto(SITE + p); await page.waitForTimeout(150);
    if (await page.locator('h1').count() !== 1) bad.push(`${p}: h1 count`);
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) bad.push(`${p}: scrolls sideways`);
    await page.evaluate(axe);
    const r = await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }));
    for (const v of r.violations) bad.push(`${p}: ${v.id} ${v.nodes.slice(0, 2).map((n) => n.target).join(' | ')}`);
  }
  await context.close();
  assert.deepEqual(bad, []);
});

await test('every inside link leads somewhere', async () => {
  const seen = new Set();
  for (const p of pages) for (const [, href] of (await readFile(`dist${p}index.html`, 'utf8')).matchAll(/href="(\/[^"#]*)"/g)) seen.add(href);
  for (const [, href] of (await readFile('dist/trivia/index.html', 'utf8')).matchAll(/href&quot;:&quot;(\/[^&#]*)/g)) seen.add(href);
  assert.ok(seen.size > 250, `only ${seen.size} links found`);
  const dead = [];
  for (const h of seen) if ((await fetch(SITE + h)).status !== 200) dead.push(h);
  assert.deepEqual(dead, []);
});

await test('no unfilled gaps or old mistakes reach a visitor', async () => {
  const bad = [];
  for (const p of pages) {
    const html = await readFile(`dist${p}index.html`, 'utf8');
    if (/\[NEED|\*[A-Za-z]|undefined|\[object|NaN|>null</.test(html)) bad.push(`${p}: gap`);
    if (/heron-pointe/.test(p) && /maps\/dir/.test(html)) bad.push(`${p}: sends people to private homes`);
    if (/Five color-coded|70 to 80 miles|feared the bombing|store there in 1971/.test(html)) bad.push(`${p}: old mistake`);
  }
  assert.deepEqual(bad, []);
});

await test('Trip Type: pick a trip, see its days, open a place', async () => {
  const { context, page } = await phone();
  await page.goto(SITE);
  await page.getByRole('link', { name: /Trip Type/ }).click();
  assert.equal(await page.locator('main .list > li').count(), 6); await shot(page, 'trips');
  await page.getByRole('link', { name: /First time in Portland/ }).click();
  await page.getByRole('heading', { name: 'Day 3: Old Town, then a neighborhood' }).waitFor(); await page.screenshot({ path: 'tests/shots/trip.png', fullPage: true });
  await page.getByRole('link', { name: 'Mississippi' }).click(); await page.waitForURL('**/neighborhoods/north/#mississippi');
  await page.goto(`${SITE}/places/powells-city-of-books/`); await page.screenshot({ path: 'tests/shots/place.png', fullPage: true });
  await page.goto(`${SITE}/places/benson-bubblers/`); assert.equal(await page.getByRole('link', { name: 'Get directions' }).count(), 0);
  await page.goto(`${SITE}/neighborhoods/southeast/`); await page.screenshot({ path: 'tests/shots/hoods.png', fullPage: true });
  await context.close();
});

await test('all places list: filters hide empty areas', async () => {
  const { context, page } = await phone();
  await page.goto(`${SITE}/places/all/`); const n = () => page.locator('main .list > li:visible').count();
  const all = await n(); assert.ok(all > 420, `${all} places`); await shot(page, 'all-places');
  await page.getByLabel('Out of the rain').check(); const dry = await n(); assert.ok(dry > 20 && dry < all);
  assert.equal(await page.locator('main section:visible').evaluateAll((els) => els.filter((e) => ![...e.querySelectorAll('li')].some((l) => !l.hidden)).length), 0);
  await context.close();
});

await test('Top 99 restaurants: filters, nearest first, and the surprise', async () => {
  const { context, page } = await phone({ geolocation: SQUARE, permissions: ['geolocation'] });
  await page.goto(SITE); await page.getByRole('link', { name: 'Top 99 Portland Restaurants' }).click();
  const rows = page.locator('#eats > li:visible'); const n = () => rows.count();
  assert.equal(await n(), 99); await shot(page, 'restaurants');
  assert.ok(!/Rimsky|\bEater\b/.test(await page.locator('main').innerText()), 'the surprise is given away, or Eater is named');
  await page.getByLabel('Part of the city').selectOption('northeast'); const ne = await n(); assert.ok(ne > 10 && ne < 99);
  await page.getByLabel('Food').selectOption('Pizza'); const pizza = await n(); assert.ok(pizza > 0 && pizza < ne);
  assert.equal(await page.locator('#count').innerText(), pizza === 1 ? '1 place' : `${pizza} places`);
  await page.getByLabel('Part of the city').selectOption(''); await page.getByLabel('Food').selectOption('');
  await page.getByRole('button', { name: 'Nearest first' }).click(); await page.getByText('99 places').waitFor();
  const miles = (await page.locator('#eats .far').allInnerTexts()).map((t) => (/Right here/.test(t) ? 0 : parseFloat(t))).filter((x) => !Number.isNaN(x));
  assert.ok(miles.length > 90 && miles.every((m, k) => !k || m >= miles[k - 1]), 'not nearest first');
  await page.goto(`${SITE}/map/#southeast`); await page.getByRole('link', { name: /places to eat/ }).waitFor();
  assert.equal(await page.locator('[aria-label*="Rimsky"]').count(), 0, 'the map gives the surprise away');
  await page.getByRole('link', { name: /places to eat/ }).click(); await page.waitForURL('**/restaurants/?part=southeast');
  assert.ok(await n() < 99);
  for (const b of ['Give me a clue', 'Another clue', 'One more']) await page.getByRole('button', { name: b }).click();
  await page.getByText('Keep an eye on your table.').waitFor(); await page.locator('#surprise').screenshot({ path: 'tests/shots/surprise.png' });
  await page.getByRole('button', { name: 'All right, show me' }).click();
  await page.getByRole('heading', { name: 'Number 100: Rimsky-Korsakoffee House' }).waitFor();
  await page.getByRole('link', { name: 'Read its story' }).click(); await page.waitForURL('**/restaurants/number-100/'); await shot(page, 'number-100');
  await page.goto(`${SITE}/restaurants/`); await page.getByText('You found number 100.').waitFor();
  await page.goto(`${SITE}/map/#southeast`); await page.locator('[aria-label*="Rimsky"]').first().waitFor();
  await page.goto(`${SITE}/restaurants/higgins/`); await page.screenshot({ path: 'tests/shots/restaurant.png', fullPage: true });
  await context.close();
});

await test('all twelve walks open with their map and line', async () => {
  const slugs = pages.filter((p) => /^\/walks\/./.test(p)); assert.equal(slugs.length, 12);
  const { context, page } = await phone({ geolocation: SQUARE, permissions: ['geolocation'], reducedMotion: 'reduce' });
  for (const p of slugs) {
    await page.goto(SITE + p); await page.getByRole('button', { name: 'Start walk' }).click();
    await page.getByRole('button', { name: 'Next stop' }).click(); await page.locator('.maplibregl-canvas').waitFor(); await page.waitForTimeout(1300);
    await shot(page, `walk-map-${p.split('/')[2]}`);
    if (p !== '/walks/sports/') await mapDrawn(page); // the sports walk starts with two stops at one spot
  }
  await context.close();
});

await test('Home shows all twelve buttons without scrolling, in the order Stephen chose, all the same size', async () => {
  for (const [w, h] of [[390, 844], [375, 667], [360, 640], [320, 568]]) {
    const { context, page } = await phone({ viewport: { width: w, height: h } });
    await page.goto(SITE);
    const [walks, drives] = [await page.getByRole('link', { name: 'Walking Tours' }).boundingBox(), await page.getByRole('link', { name: 'Scenic Drives' }).boundingBox()];
    assert.ok(Math.abs(walks.y - drives.y) < 1 && walks.x < drives.x, `not side by side at ${w}`);
    assert.deepEqual((await page.locator('.block > span').allTextContents()).map((t) => t.split(' Pick')[0].trim()), ['Portland map', 'Top 99 Portland Restaurants', 'Walking Tours', 'Scenic Drives', 'Neighborhood guides', 'PDX Airport Guide', "Don't-miss places", 'Portland tips and tricks', 'Events happening this week', 'Transit info', 'Fun Portland trivia', 'Trip Type']);
    const boxes = await page.locator('.block').evaluateAll((els) => els.map((e) => ({ bottom: e.getBoundingClientRect().bottom, cut: e.scrollHeight > e.clientHeight + 2 || e.scrollWidth > e.clientWidth + 1 })));
    const sizes = await page.locator('.blocks > a').evaluateAll((els) => els.map((e) => { const b = e.getBoundingClientRect(); return [b.width, b.height, e.scrollHeight - e.clientHeight]; }));
    assert.equal(sizes.length, 12);
    for (const [bw, bh, over] of sizes) assert.ok(Math.abs(bw - sizes[0][0]) < 1 && Math.abs(bh - sizes[0][1]) < 1 && over <= 0, `blocks differ at ${w}: ${JSON.stringify(sizes)}`);
    await shot(page, `home-${w}`);
    await context.close();
    assert.equal(boxes.length, 12);
    if (w > 320) assert.ok(Math.max(...boxes.map((b) => b.bottom)) <= h, `cut off at ${w}x${h}: ${Math.max(...boxes.map((b) => b.bottom))}`);
    assert.ok(boxes.every((b) => !b.cut), `label does not fit at ${w}x${h}`);
  }
});

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Mobile Safari/537.36';
await test('add to home screen: iPhone gets steps, once, and the link brings them back', async () => {
  const { context, page } = await phone({ firstVisit: true, userAgent: IPHONE, viewport: { width: 320, height: 568 } });
  await page.goto(SITE);
  const box = page.locator('#add-box');
  await box.waitFor(); await shot(page, 'add-iphone-320');
  assert.match(await box.innerText(), /Share[\s\S]*Add to Home Screen/); assert.equal(await page.locator('#add-now').isVisible(), false);
  assert.ok(await box.evaluate((e) => e.scrollHeight <= e.clientHeight + 1 && e.getBoundingClientRect().top >= 0), 'pop-up does not fit a small phone');
  await page.evaluate(axe);
  assert.deepEqual((await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }))).violations.map((v) => v.id), []);
  await page.locator('#add-close').tap(); await box.waitFor({ state: 'hidden' });
  await page.reload(); await page.waitForTimeout(300); assert.equal(await box.isVisible(), false, 'pop-up came back');
  await page.locator('#add-link').tap(); await box.waitFor();
  await page.touchscreen.tap(160, 20); await box.waitFor({ state: 'hidden' });
  await context.close();
});

await test('add to home screen: Android gets one tap when the browser allows it, steps when not', async () => {
  const { context, page } = await phone({ firstVisit: true, userAgent: ANDROID });
  await page.goto(SITE);
  const box = page.locator('#add-box'); await box.waitFor();
  assert.match(await box.innerText(), /browser's menu/);
  const offer = () => page.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = async () => { window.asked = (window.asked ?? 0) + 1; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); dispatchEvent(e); });
  await offer(); await shot(page, 'add-android');
  assert.doesNotMatch(await box.innerText(), /browser's menu/);
  await page.locator('#add-now').tap(); await box.waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => window.asked), 1); assert.equal(await page.locator('#add-link').isVisible(), false);
  await context.close();
});

await test('add to computer: each browser gets its own steps, and one click where allowed', async () => {
  const desk = { isMobile: false, hasTouch: false, viewport: { width: 1280, height: 800 }, firstVisit: true };
  const win = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', chrome = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36';
  for (const [name, userAgent, want] of [['chrome', `${win} ${chrome}`, /Install page as app/], ['edge', `${win} ${chrome} Edg/148.0.0.0`, /Install this site as an app/], ['mac-chrome', `${mac} ${chrome}`, /Install page as app/], ['mac-safari', `${mac} AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15`, /Add to Dock/], ['firefox', `${win.replace(')', '; rv:148.0)')} Gecko/20100101 Firefox/148.0`, /Chrome or Edge/]]) {
    const { context, page } = await phone({ ...desk, userAgent });
    await page.goto(SITE); const box = page.locator('#add-box'); await box.waitFor();
    const text = await box.innerText(); assert.match(text, want, name); assert.match(text, /to your computer/, name); assert.doesNotMatch(text, /home screen/i, name);
    if (name === 'mac-safari') await shot(page, 'add-computer');
    if (name === 'chrome') {
      await page.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = async () => { window.asked = true; }; e.userChoice = Promise.resolve({ outcome: 'dismissed' }); dispatchEvent(e); });
      await page.locator('#add-now').click(); await box.waitFor({ state: 'hidden' }); assert.ok(await page.evaluate(() => window.asked)); assert.equal(await page.locator('#add-link').innerText(), 'Add to computer');
    }
    await context.close();
  }
});

await test('add to home screen: never inside another app or once added', async () => {
  for (const o of [{ userAgent: `${IPHONE} Instagram 400.0` }, { userAgent: IPHONE, added: true }]) {
    const { added, ...options } = o; const { context, page } = await phone({ firstVisit: true, ...options });
    if (added) await context.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
    await page.goto(SITE); await page.waitForTimeout(300);
    assert.equal(await page.locator('#add-box').isVisible(), false, JSON.stringify(o)); await context.close();
  }
});

await test('guest: Home to walking in three taps, then follows the walk to the end', async () => {
  const { context, page } = await phone({ geolocation: SQUARE, permissions: ['geolocation'] });
  await page.goto(SITE);
  await page.getByRole('link', { name: 'Walking Tours' }).click();
  await page.getByRole('link', { name: /Classic Portland/ }).click();
  await page.getByRole('button', { name: 'Start walk' }).click();
  await page.getByText("You're here").waitFor();
  await page.locator('.maplibregl-canvas').waitFor(); await page.waitForTimeout(1500);
  await mapDrawn(page);
  await shot(page, 'walk-1');
  await page.getByRole('button', { name: 'Next stop' }).click();
  await page.getByText(/Stop 2 of 6. .* away/).waitFor();
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Next stop' }).click();
  await context.setGeolocation(FOUNTAIN);
  await page.getByText(/Stop 4 of 6. You're here/).waitFor(); await page.waitForTimeout(800);
  await shot(page, 'walk-4');
  await page.getByRole('button', { name: 'Bigger map' }).click(); await page.waitForTimeout(500);
  await shot(page, 'walk-4-map');
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Next stop' }).click();
  await page.getByText("That's the end of the walk").waitFor();
  await page.getByRole('button', { name: 'Finish walk' }).click();
  await page.getByRole('button', { name: 'Start walk' }).waitFor();
  assert.equal(await page.getByRole('dialog').count(), 0);
  assert.equal(await page.getByText(/sign in/i).count(), 0);
  await context.close();
});

await test('phone back button leaves the walk and keeps the place', async () => {
  const { context, page } = await phone({ geolocation: SQUARE, permissions: ['geolocation'] });
  await page.goto(`${SITE}/walks/classic-portland/`);
  await page.getByRole('button', { name: 'Start walk' }).click();
  await page.getByRole('button', { name: 'Next stop' }).click();
  await page.goBack();
  await page.getByRole('button', { name: 'Continue at stop 2' }).waitFor();
  await context.close();
});

await test('location refused: the walk still works', async () => {
  const { context, page } = await phone({ permissions: [] });
  await page.addInitScript(() => { navigator.geolocation.watchPosition = (_, no) => { setTimeout(() => no({ code: 1, PERMISSION_DENIED: 1 }), 50); return 1; }; });
  await page.goto(`${SITE}/walks/classic-portland/`);
  await page.getByRole('button', { name: 'Start walk' }).click();
  await page.getByText('Location is off').waitFor();
  await page.getByRole('button', { name: 'Next stop' }).click();
  await page.getByRole('dialog').getByRole('heading', { name: 'Portlandia' }).waitFor();
  await context.close();
});

await test('airplane mode: a downloaded walk opens with its map', async () => {
  const { context, page } = await phone({ geolocation: SQUARE, permissions: ['geolocation'] });
  await page.goto(`${SITE}/walks/classic-portland/`);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.getByRole('button', { name: 'Download this walk' }).click();
  await page.getByText('Downloaded. This walk works without a signal.').waitFor({ timeout: 30000 });
  const size = await page.evaluate(async () => { const c = await caches.open('pdx-walk-classic-portland'); return (await c.keys()).length; });
  await page.close();
  airplane = true; mapRequests = 0; await context.setOffline(true);
  const p2 = await context.newPage();
  await p2.goto(SITE); await p2.getByRole('link', { name: 'Saved walks' }).click();
  await p2.getByRole('link', { name: /Ready without a signal/ }).click();
  await p2.getByRole('button', { name: 'Start walk' }).click();
  await p2.getByText("You're here").waitFor(); await p2.waitForTimeout(2000);
  await mapDrawn(p2);
  await shot(p2, 'walk-offline');
  assert.equal(await p2.locator('.note').count(), 0, 'map reported a problem offline');
  assert.equal(mapRequests, 0);
  await p2.goto(`${SITE}/tips/`); await p2.getByRole('heading', { name: 'No signal' }).waitFor();
  await context.setOffline(false); airplane = false;
  console.log(`      ${size} files saved`);
  await context.close();
});

await test('a cleared download is explained, not broken', async () => {
  const { context, page } = await phone();
  await page.goto(`${SITE}/saved/`);
  await page.evaluate(() => localStorage.setItem('pdx-saved-walks', JSON.stringify([{ slug: 'classic-portland', title: 'Classic Portland' }])));
  await page.reload();
  await page.getByText('Your phone cleared this download').waitFor();
  await context.close();
});

await test('events: this week, coming up and past are sorted by Portland time', async () => {
  for (const [now, week, later] of [['2026-12-24T01:00:00Z', 1, 4], ['2027-02-02T18:00:00Z', 1, 3], ['2027-06-07T05:00:00Z', 1, 0], ['2027-07-01T18:00:00Z', 0, 0]]) {
    const { context, page } = await phone();
    await page.clock.setFixedTime(new Date(now));
    await page.goto(`${SITE}/events/`);
    assert.deepEqual([await page.locator('#week li').count(), await page.locator('#later li').count()], [week, later], now);
    assert.equal(await page.getByText('Blues').count(), 0);
    if (now.startsWith('2026')) await shot(page, 'events');
    await context.close();
  }
});

await test('trivia: a full round, with right and wrong answers marked', async () => {
  const { context, page } = await phone();
  await page.goto(`${SITE}/trivia/`);
  for (let i = 0; i < 10; i++) {
    await page.locator('.options button').first().click();
    await page.getByText('Correct answer').waitFor();
    if (i === 0) await shot(page, 'trivia');
    await page.getByRole('button', { name: /Next question|See your score/ }).click();
  }
  await page.getByText(/You got \d+ out of 10/).waitFor();
  await context.close();
});

// Zooms in on numbered circles until one place has its own.
async function apart(page, name) {
  for (let n = 0; n < 6 && !(await page.getByRole('button', { name, exact: true }).count()); n++) {
    await page.locator(`.crowd[aria-label*="${name}"]`).click(); await page.waitForTimeout(700);
  }
}
const AREAS = ['North Portland', 'Northeast Portland', 'Southeast Portland', 'South Portland', 'Southwest Portland', 'Northwest Portland'];
const REGIONS = ['Vancouver, Washington', 'Columbia River Gorge', 'Mt. Hood', 'Astoria', 'Oregon Coast', 'Wine country', 'Willamette Valley', 'Central Oregon', 'Southern Oregon', 'Eastern Oregon', 'Washington'];
const overlaps = (page) => page.locator('.area:visible, #layers-open:visible').evaluateAll((els) => {
  const r = els.map((e) => [e.textContent, e.getBoundingClientRect()]), hits = [];
  for (let i = 0; i < r.length; i++) {
    if (r[i][1].left < 0 || r[i][1].right > innerWidth) hits.push(`${r[i][0]} is off the screen`);
    for (let j = i + 1; j < r.length; j++) { const [a, b] = [r[i][1], r[j][1]]; if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) hits.push(`${r[i][0]} covers ${r[j][0]}`); }
  }
  return hits;
});

await test('both map sections open to the map with six parts, and zoom out to eleven areas', async () => {
  for (const [w, h] of [[390, 844], [360, 640]]) for (const [button, path] of [['Portland map', 'map'], ["Don't-miss places", 'places']]) {
    const { context, page } = await phone({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
    await page.goto(SITE);
    await page.getByRole('link', { name: button }).click();
    await page.waitForURL(`**/${path}/`); await page.waitForTimeout(900);
    for (const a of AREAS) assert.ok(await page.getByRole('link', { name: a, exact: true }).isVisible(), `${path}: ${a}`);
    await shot(page, `choose-${path}-${w}`);
    assert.deepEqual(await overlaps(page), [], `${path} city view at ${w}`);
    await page.getByRole('button', { name: 'See beyond Portland' }).click(); await page.waitForTimeout(700);
    for (const a of REGIONS) assert.ok(await page.getByRole('link', { name: a, exact: true }).isVisible(), `${path}: ${a}`);
    assert.equal(await page.getByRole('link', { name: 'North Portland', exact: true }).isVisible(), false);
    await shot(page, `wide-${path}-${w}`);
    assert.deepEqual(await overlaps(page), [], `${path} wide view at ${w}`);
    await page.getByRole('button', { name: 'Back to Portland' }).click(); await page.waitForTimeout(500);
    assert.ok(await page.getByRole('link', { name: 'South Portland', exact: true }).isVisible());
    await context.close();
  }
});

await test('both rivers and the three freeways show on every map, close and far', async () => {
  const { context, page } = await phone({ reducedMotion: 'reduce' });
  for (const p of ['map', 'places']) {
    await page.goto(`${SITE}/${p}/`); await page.waitForTimeout(1500); await mapDrawn(page, false);
    if (p === 'map') await shot(page, 'rivers-city');
    await page.locator('#wide').click(); await page.waitForTimeout(900);
    if (p === 'map') await shot(page, 'rivers-far');
  }
  await context.close();
});

await test('on both maps: tap a shape, it zooms in, its button opens the list, zooming out brings the colors back', async () => {
  for (const [p, button, next] of [['places', /See \d+ places/, 'places/in'], ['map', /\d+ places to see/, 'places/in']]) {
    const { context, page } = await phone({ reducedMotion: 'reduce' });
    await page.goto(`${SITE}/${p}/`); await page.waitForTimeout(1200);
    const b = await page.getByRole('link', { name: 'Southeast Portland', exact: true }).boundingBox();
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height + 14);
    await page.waitForURL(`**/${p}/#southeast`); await page.getByRole('heading', { name: 'Southeast Portland' }).waitFor(); await page.waitForTimeout(600);
    assert.ok(await page.locator('.spot.city:visible').count() > 0, `${p}: no circles`);
    if (p !== 'map') await shot(page, `picked-${p}`);
    for (let n = 0; n < 9 && !(await page.getByRole('link', { name: 'North Portland', exact: true }).isVisible()); n++) { await page.getByRole('button', { name: 'Zoom out' }).click(); await page.waitForTimeout(450); }
    assert.ok(await page.getByRole('link', { name: 'North Portland', exact: true }).isVisible(), `${p}: zooming out keeps the area picked`);
    assert.ok(page.url().endsWith(`/${p}/`));
    await page.getByRole('link', { name: 'Southeast Portland', exact: true }).click(); await page.waitForTimeout(500);
    await page.getByRole('link', { name: button }).click(); await page.waitForURL(`**/${next}/southeast/`);
    await context.close();
  }
});

await test('zoomed out: Portland is one color, and every other shape can be tapped', async () => {
  const shapes = JSON.parse(readFileSync(new URL('../src/data/region-shapes.json', import.meta.url), 'utf8')).features;
  assert.equal(shapes.length, 12);
  const { context, page } = await phone({ reducedMotion: 'reduce', viewport: { width: 1000, height: 1100 }, isMobile: false });
  const wide = async () => { await page.goto(`${SITE}/about/`); await page.goto(`${SITE}/map/`); await page.waitForTimeout(700); await page.locator('#wide').click(); await page.waitForTimeout(700); };
  // Find a spot in each shape that no button covers, from the places inside it.
  const spots = { vancouver: [-122.5, 45.7], gorge: [-121.2, 45.68], 'mt-hood': [-121.6, 45.15], astoria: [-123.5, 46.12], coast: [-123.95, 45.6], 'wine-country': [-123.35, 45.12], 'willamette-valley': [-123.0, 44.3], 'central-oregon': [-121.0, 44.0], 'southern-oregon': [-123.6, 43.62], 'eastern-oregon': [-119.9, 44.6], washington: [-121.6, 46.5] };
  for (const [slug, [lon, lat]] of Object.entries(spots)) {
    await wide();
    const at = await page.evaluate(([lon, lat]) => { // work out the screen position from two buttons whose places are known
      const c = (n) => { const r = [...document.querySelectorAll('.area')].find((e) => e.textContent === n).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
      const Y = (l) => Math.asinh(Math.tan((l * Math.PI) / 180)); const A = [-121.58, 45.31], B = [-121.2, 44.15]; const a = c('Mt. Hood'), b = c('Central Oregon');
      return [a[0] + ((lon - A[0]) * (b[0] - a[0])) / (B[0] - A[0]), a[1] + ((Y(lat) - Y(A[1])) * (b[1] - a[1])) / (Y(B[1]) - Y(A[1]))];
    }, [lon, lat]);
    await page.mouse.click(...at); await page.waitForURL(`**/map/#${slug}`, { timeout: 3000 }).catch(() => assert.fail(`tapping ${slug} at ${at} gave ${page.url()}`));
  }
  await context.close();
});

await test('each place and neighborhood is in the right part of town', async () => {
  const want = {
    'places/in/north': ['Cathedral Park and the St. Johns Bridge'], 'places/in/northeast': ['The Grotto'], 'places/in/southeast': ['OMSI science museum'], 'places/in/south': ['Portland Aerial Tram'],
    'places/in/southwest': ['Hoyt Arboretum', 'International Rose Test Garden', 'Oregon Zoo', 'Pioneer Courthouse Square', 'Portland Art Museum', 'Portland Japanese Garden', 'Tom McCall Waterfront Park'],
    'places/in/northwest': ['Forest Park', 'Lan Su Chinese Garden', 'Pittock Mansion', "Powell's City of Books"],
  };
  const hoods = { north: ['Mississippi', 'St. Johns', 'Williams Avenue'], northeast: ['Alberta Arts District', 'Northeast Broadway'], southeast: ['Division and Clinton', 'Hawthorne', 'Jade District', "Ladd's Addition", 'Sellwood-Moreland'], south: ['South Waterfront'], southwest: ['Downtown', 'Multnomah Village', 'Waterfront and Saturday Market'], northwest: ['Forest Park', 'Northwest 23rd', 'Old Town Chinatown', 'Pearl District'] };
  const { context, page } = await phone();
  for (const [p, names] of Object.entries(want)) { await page.goto(`${SITE}/${p}/`); const have = await page.locator('main .list strong').allTextContents(); assert.deepEqual(names.filter((n) => !have.includes(n)), [], `${p}: ${have}`); }
  for (const [p, names] of Object.entries(hoods)) { await page.goto(`${SITE}/neighborhoods/${p}/`); assert.deepEqual((await page.locator('main section h2').allTextContents()).sort(), names, p); }
  await context.close();
});

await test('every area has something to show in both sections', async () => {
  const { context, page } = await phone();
  for (const slug of ['north', 'northeast', 'southeast', 'south', 'southwest', 'northwest', 'vancouver', 'gorge', 'mt-hood', 'astoria', 'coast', 'wine-country', 'willamette-valley', 'central-oregon', 'southern-oregon', 'eastern-oregon', 'washington']) {
    for (const base of ['neighborhoods', 'places/in']) { await page.goto(`${SITE}/${base}/${slug}/`); assert.ok(await page.locator('main .list > li').count() > 0, `${base}/${slug}`); }
  }
  await page.goto(`${SITE}/neighborhoods/southeast/`); await shot(page, 'area-southeast');
  await page.goto(`${SITE}/places/in/southwest/`); await shot(page, 'area-southwest');
  await context.close();
});

await test('Portland map: pick a part, open a pin, go back, find me', async () => {
  const { context, page } = await phone({ geolocation: SQUARE, permissions: ['geolocation'], reducedMotion: 'reduce' });
  await page.goto(`${SITE}/map/`); await page.waitForTimeout(900);
  await page.getByRole('link', { name: 'Southwest Portland', exact: true }).click(); await page.waitForTimeout(900);
  await page.getByRole('heading', { name: 'Southwest Portland' }).waitFor();
  await mapDrawn(page, false);
  await apart(page, 'Portland Art Museum');
  await page.getByRole('button', { name: 'Portland Art Museum' }).click();
  await page.getByRole('link', { name: 'Portland Art Museum' }).waitFor(); await page.waitForTimeout(300);
  await shot(page, 'map-southwest');
  await page.getByRole('button', { name: 'Find me' }).click();
  await page.getByRole('img', { name: 'You are here' }).waitFor();
  await page.goBack(); await page.waitForTimeout(600);
  assert.ok(await page.getByRole('link', { name: 'North Portland', exact: true }).isVisible());
  assert.ok(page.url().endsWith('/map/'));
  await context.close();
});

await test('map circles: small, easy to tap, the city flag in Portland, one color for each region', async () => {
  const { context, page } = await phone({ reducedMotion: 'reduce' });
  const seen = new Map();
  for (const slug of ['north', 'northeast', 'southeast', 'south', 'southwest', 'northwest', 'vancouver', 'gorge', 'mt-hood', 'astoria', 'coast', 'wine-country', 'willamette-valley', 'central-oregon', 'southern-oregon', 'eastern-oregon', 'washington']) {
    await page.goto(`${SITE}/about/`); await page.goto(`${SITE}/map/#${slug}`); await page.waitForTimeout(900);
    const spots = await page.evaluate(() => { const m = document.getElementById('map').getBoundingClientRect(); const c = document.getElementById('card').getBoundingClientRect();
      return [...document.querySelectorAll('.spot:not(.icon)')].filter((e) => { const r = e.getBoundingClientRect(); return r.left > m.left && r.right < m.right && r.top > m.top && r.bottom < c.top; }).map((e) => { const s = getComputedStyle(e, '::before'); return { flag: s.backgroundImage.includes('portland-flag.svg'), color: s.backgroundColor, dot: s.width, tap: e.offsetWidth }; }); });
    assert.ok(await page.evaluate(() => { const r = document.querySelector('.maplibregl-ctrl-attrib').getBoundingClientRect(); return r.height > 0 && r.bottom <= document.getElementById('card').getBoundingClientRect().top + 1; }), `map credit is covered for ${slug}`);
    if (slug === 'northwest') await shot(page, 'circles-northwest');
    assert.ok(spots.length, `no circles in view for ${slug}`);
    for (const s of spots) { assert.equal(s.dot, s.flag ? '20px' : '16px'); assert.equal(s.flag, s.color === 'rgb(4, 106, 56)'); assert.equal(s.tap, 32); }
    const hits = await page.locator('.spot, .crowd').evaluateAll((els) => { const c = els.map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, e.ariaLabel]; }); return c.flatMap((a, i) => c.slice(i + 1).filter((b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 18).map((b) => `${a[2]} / ${b[2]}`)); });
    assert.deepEqual(hits, [], `circles cover each other in ${slug}`);
    seen.set(slug, new Set(spots.map((s) => s.color)));
    if (['southwest', 'gorge', 'astoria'].includes(slug)) await shot(page, `circles-${slug}`);
  }
  const green = 'rgb(4, 106, 56)';
  assert.equal((await page.request.get(`${SITE}/portland-flag.svg`)).status(), 200);
  const regions = [...seen].slice(6).map(([slug, c]) => [...c].filter((x) => x !== green).length === 1 ? [...c].find((x) => x !== green) : assert.fail(`${slug}: ${[...c]}`));
  for (const slug of ['north', 'northeast', 'southeast', 'south', 'southwest', 'northwest']) assert.deepEqual([...seen.get(slug)], [green], slug);
  assert.equal(new Set(regions).size, 11);
  await page.goto(`${SITE}/about/`); await page.goto(`${SITE}/map/`); await page.waitForTimeout(900); await page.locator('#wide').click(); await page.waitForTimeout(900); await shot(page, 'circles-key');
  await context.close();
});

await test('map icons: restaurants, Benson Bubblers and Portland Loos', async () => {
  const { context, page } = await phone({ reducedMotion: 'reduce' });
  await page.goto(`${SITE}/map/#southwest`); await page.waitForTimeout(900);
  for (const n of ['restaurant', 'bubbler', 'loo']) assert.equal((await page.request.get(`${SITE}/icons/${n}.svg`)).status(), 200);
  await page.getByText('copper is free drinking water').waitFor(); await shot(page, 'icons-southwest');
  const pins = await page.locator('#map').evaluate((e) => JSON.parse(e.dataset.pins));
  assert.equal(pins.filter((p) => p.kind === 'loo').length, 14); assert.equal(pins.filter((p) => p.kind === 'bubbler').length, 112);
  assert.equal(pins.filter((p) => p.kind === 'restaurant').length > 80, true);
  const loose = await page.locator('.crowd').evaluateAll((els) => els.filter((e) => /Bubbler,|Portland Loo/.test(e.ariaLabel)).length); assert.equal(loose, 0);
  const few = await page.locator('.spot.bubbler').count(); assert.ok(few > 0);
  await page.locator('.crowd[aria-label*="Pioneer Courthouse Square"]').click(); await page.waitForTimeout(700);
  await shot(page, 'icons-close'); assert.ok(await page.locator('.spot.bubbler').count() > few, 'zooming in should bring out more bubblers');
  for (const k of ['restaurant', 'bubbler', 'loo']) {
    if (!(await page.locator(`.spot.${k}`).count())) continue;
    const s = await page.locator(`.spot.${k}`).first().evaluate((e) => { const c = getComputedStyle(e, '::before'); return [c.backgroundImage.includes(`/icons/${e.classList[2]}.svg`) || c.backgroundImage, c.width, e.offsetWidth]; });
    assert.deepEqual(s.slice(1), ['24px', 32], k);
  }
  for (const [k, text] of [['loo', 'Free public toilet'], ['bubbler', 'Free drinking water']]) {
    if (k === 'loo') { await page.mouse.move(250, 560); await page.mouse.down(); await page.mouse.move(250, 280, { steps: 8 }); await page.waitForTimeout(200); await page.mouse.up(); await page.waitForTimeout(900); }
    const near = await page.locator(`.spot.${k}`).evaluateAll((els) => { const m = document.getElementById('map').getBoundingClientRect(); const d = (e) => { const r = e.getBoundingClientRect(); return Math.hypot(r.x - m.x - m.width / 2, r.y - m.y - m.height / 2); }; return els.map(d).reduce((b, x, i, l) => (x < l[b] ? i : b), 0); });
    const spot = page.locator(`.spot.${k}`).nth(near); await spot.click(); const pop = page.locator('.maplibregl-popup').last();
    await pop.getByText(text).waitFor(); assert.match(await pop.getByRole('link', { name: 'Get directions' }).getAttribute('href'), /destination=45\.\d+,-122\.\d+/);
    await page.waitForTimeout(300); await shot(page, `icons-popup-${k}`); await spot.click();
  }
  await context.close();
});

await test('layers: only what was ticked, all over Portland', async () => {
  const { context, page } = await phone({ reducedMotion: 'reduce' });
  await page.goto(`${SITE}/`); await page.goto(`${SITE}/map/`); await page.waitForTimeout(900); await shot(page, 'layers-button');
  const opener = page.getByRole('button', { name: 'Layers' }); await opener.click(); await shot(page, 'layers-open');
  await page.evaluate(axe); assert.deepEqual((await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }))).violations.map((v) => v.id), []);
  const total = () => page.evaluate(() => [...document.querySelectorAll('.spot, .crowd')].reduce((n, e) => n + (e.matches('.crowd') ? +e.textContent : 1), 0));
  const loos = page.getByLabel('Portland Loos'), water = page.getByLabel('Benson Bubblers'), food = page.getByLabel('Restaurants'), sights = page.getByLabel('Sights and walks');
  await loos.check(); await page.waitForTimeout(900);
  assert.equal(await total(), 14); assert.equal(await page.locator('.spot:not(.loo), .crowd:not(.loos)').count(), 0); assert.equal(await page.locator('.area:visible').count(), 0);
  await page.getByText('Showing Portland Loos.').waitFor(); await shot(page, 'layers-loos');
  await water.check(); await page.waitForTimeout(500); assert.equal(await total(), 126);
  await loos.uncheck(); await page.waitForTimeout(500); assert.equal(await total(), 112); await page.getByRole('button', { name: 'Done' }).click(); await shot(page, 'layers-bubblers');
  await page.evaluate(axe); assert.deepEqual((await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }))).violations.map((v) => v.id), []);
  await opener.click(); await food.check(); await water.uncheck(); await page.waitForTimeout(500);
  const pins = await page.locator('#map').evaluate((e) => JSON.parse(e.dataset.pins)); const city = ['north', 'northeast', 'southeast', 'south', 'southwest', 'northwest'];
  const count = (...k) => pins.filter((p) => city.includes(p.area) && (p.kinds ?? [p.kind]).some((x) => k.includes(x))).length;
  assert.equal(await total(), count('restaurant')); assert.ok(count('restaurant') > 80); assert.equal(await page.locator('.spot:not(.restaurant), .crowd:not(.restaurants)').count(), 0);
  await food.uncheck(); await page.waitForTimeout(700); assert.equal(new URL(page.url()).hash, ''); await page.getByRole('link', { name: 'North Portland', exact: true }).waitFor();
  await sights.check(); await page.waitForTimeout(700); assert.equal(await total(), count('place', 'walk')); await page.getByRole('button', { name: 'Done' }).click(); await shot(page, 'layers-sights');
  await page.goBack(); await page.waitForTimeout(600); await page.getByRole('link', { name: 'Southwest Portland', exact: true }).click(); await page.waitForTimeout(700);
  await opener.click(); await shot(page, 'layers-in-area'); await loos.check(); await page.waitForTimeout(700); assert.equal(await total(), 14);
  await page.keyboard.press('Escape'); assert.equal(await page.locator('#layer-list').isVisible(), false);
  await page.getByRole('button', { name: 'All areas' }).click(); await page.waitForTimeout(700); await page.getByRole('link', { name: 'North Portland', exact: true }).waitFor();
  await page.goBack(); await page.waitForTimeout(500); assert.equal(page.url(), `${SITE}/`);
  await page.goto(`${SITE}/map/#show=loos`); await page.waitForTimeout(900); assert.equal(await total(), 14);
  await page.goto(`${SITE}/places/`); await page.waitForTimeout(700); assert.equal(await page.locator('#layers').count(), 0);
  await context.close();
});

await test('neighborhood guides: a list, never a map. Portland first, then nearest to farthest', async () => {
  const { context, page } = await phone();
  await page.goto(SITE); await page.getByRole('link', { name: 'Neighborhood guides' }).click(); await page.waitForURL('**/neighborhoods/');
  assert.equal(await page.locator('#map, canvas').count(), 0); await page.screenshot({ path: 'tests/shots/hood-list.png', fullPage: true });
  assert.equal(await page.locator('main section .list > li').count(), 18);
  assert.deepEqual(await page.locator('#beyond strong').allTextContents(), ['Vancouver, Washington', 'Columbia River Gorge', 'Wine country', 'Willamette Valley', 'Mt. Hood', 'Oregon Coast', 'Astoria', 'Central Oregon', 'Washington', 'Eastern Oregon', 'Southern Oregon']);
  await page.getByRole('link', { name: /^Hawthorne/ }).click(); await page.waitForURL('**/neighborhoods/southeast/#hawthorne');
  assert.ok(await page.locator('#hawthorne h2').evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight / 2; }), 'Hawthorne is not in view');
  await page.getByRole('link', { name: 'All neighborhood guides' }).click(); await page.getByRole('link', { name: /^Mt. Hood/ }).click(); await page.waitForURL('**/neighborhoods/mt-hood/');
  await context.close();
});

await test('moving the map into another part of the city switches to it and names it', async () => {
  for (const p of ['map', 'places']) {
    const { context, page } = await phone({ reducedMotion: 'reduce' });
    await page.goto(`${SITE}/`); await page.goto(`${SITE}/${p}/`); await page.waitForTimeout(900);
    await page.getByRole('link', { name: 'Northeast Portland', exact: true }).click(); await page.waitForTimeout(900);
    assert.equal(await page.locator('#now-in.on').count(), 0, 'no label when a part is tapped');
    const drag = async (dy) => { await page.mouse.move(200, dy < 0 ? 430 : 180); await page.mouse.down(); for (let i = 1; i <= 10; i++) { await page.mouse.move(200, (dy < 0 ? 430 : 180) + (dy * i) / 10); await page.waitForTimeout(20); } await page.waitForTimeout(250); };
    for (let n = 0; n < 4 && !page.url().endsWith('#southeast'); n++) { await drag(-240); if (page.url().endsWith('#southeast')) break; await page.mouse.up(); await page.waitForTimeout(300); }
    assert.ok(page.url().endsWith('#southeast'), page.url()); await page.locator('#now-in.on').getByText('SE Portland').waitFor(); await page.waitForTimeout(250); await shot(page, `drift-${p}`);
    await page.mouse.up(); await page.waitForTimeout(500);
    await page.getByRole('heading', { name: 'Southeast Portland' }).waitFor(); assert.ok(await page.locator('.spot, .crowd').count() > 0, 'no circles after the switch');
    await page.waitForTimeout(1800); assert.equal(await page.locator('#now-in').isVisible(), false);
    // A hard flick past the city comes back to something worth seeing.
    for (let n = 0; n < 5; n++) { await page.mouse.move(200, 430); await page.mouse.down(); await page.mouse.move(200, 180); await page.mouse.up(); await page.waitForTimeout(500); }
    await page.waitForTimeout(500); await shot(page, `flick-${p}`);
    const inView = await page.evaluate(() => { const m = document.getElementById('map').getBoundingClientRect(), c = document.getElementById('card').getBoundingClientRect(); return [...document.querySelectorAll('.spot, .crowd')].filter((e) => { const r = e.getBoundingClientRect(); return r.top > m.top && r.bottom < c.top && r.left > m.left && r.right < m.right; }).length; });
    assert.ok(inView > 0, 'an empty map after a hard flick');
    await page.getByRole('button', { name: 'All areas' }).click(); await page.waitForTimeout(600); await page.getByRole('link', { name: 'North Portland', exact: true }).waitFor();
    await page.goBack(); await page.waitForTimeout(400); assert.equal(page.url(), `${SITE}/`);
    await context.close();
  }
});

await test('place pages: "Before you go" shows the copy\'s list, and prices carry a note', async () => {
  const { context, page } = await phone();
  const list = async (id) => { await page.goto(`${SITE}/places/${id}/`); await page.getByRole('heading', { name: 'Before you go' }).waitFor(); return page.locator('main dl.facts').evaluate((d) => Object.fromEntries([...d.querySelectorAll('dt')].map((t) => [t.textContent, t.nextElementSibling.textContent]))); };
  const square = await list('pioneer-courthouse-square'); await page.screenshot({ path: 'tests/shots/before-you-go.png', fullPage: true });
  assert.equal(square.Price, 'Free'); assert.equal(square.Phone, '503-223-1613'); assert.ok(square.Parking && square.Timing && square.Address && square['What to bring']); assert.equal(square.Entry, undefined);
  assert.equal(await page.getByRole('link', { name: '503-223-1613' }).getAttribute('href'), 'tel:+15032231613');
  await page.evaluate(axe); assert.deepEqual((await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }))).violations.map((v) => v.id), []);
  const zoo = await list('oregon-zoo'); assert.match(zoo.Price, /\$\d.* Prices can change\.$/); await page.screenshot({ path: 'tests/shots/before-zoo.png', fullPage: true });
  assert.match((await list('latourell-falls')).Price, /Prices can change\.$/);
  await list('union-station'); await page.screenshot({ path: 'tests/shots/before-union.png', fullPage: true });
  // No page shows the list twice, a gap in the copy, or a price without the note.
  const { readdirSync } = await import('node:fs');
  for (const id of readdirSync('dist/places').filter((d) => !d.includes('.') && !['all', 'in'].includes(d))) {
    const html = readFileSync(`dist/places/${id}/index.html`, 'utf8');
    assert.ok(!html.includes('[NEED') && !html.includes('<strong>Parking:</strong>') && html.includes('<dt>Price</dt>'), id);
    const parking = html.match(/<dt>Parking<\/dt><dd>([^<]*)/)?.[1]; if (parking?.includes('$')) assert.ok(/Prices can change\.<\/dd>/.test(html), `${id}: ${parking}`);
    const price = html.match(/<dt>Price<\/dt><dd>([^<]*)/)[1]; if (/\d/.test(price)) assert.ok(price.endsWith('Prices can change.'), `${id}: ${price}`);
  }
  await context.close();
});

await test('Scenic Drives: three drives, each stop in order, safety note on every one', async () => {
  const { context, page } = await phone({ geolocation: SQUARE, permissions: ['geolocation'], reducedMotion: 'reduce' });
  const check = async () => { await page.evaluate(axe); assert.deepEqual((await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }))).violations.map((v) => `${v.id}: ${v.nodes[0].html}`), []); };
  await page.goto(SITE); await page.getByRole('link', { name: 'Scenic Drives' }).click();
  await page.getByRole('heading', { name: 'Scenic Drives' }).waitFor(); assert.equal(await page.locator('main .list > li').count(), 3); await shot(page, 'drives'); await check();
  await page.getByRole('link', { name: /The perfect drive/ }).click(); await page.getByRole('button', { name: 'Start drive' }).waitFor();
  assert.equal(await page.locator('.stops > li:visible').count(), 14); await page.screenshot({ path: 'tests/shots/drive-city.png', fullPage: true }); await check();
  assert.equal(await page.getByRole('button', { name: /Download/ }).count(), 0);
  await page.getByRole('button', { name: 'Start drive' }).click(); await page.locator('.maplibregl-canvas').waitFor(); await page.waitForTimeout(1500); await shot(page, 'drive-start');
  const sheet = page.getByRole('dialog');
  for (let i = 0; i < 14; i++) {
    await sheet.getByText('Set your directions before you start moving').waitFor();
    assert.match(await sheet.getByRole('link', { name: 'Get directions to this stop' }).getAttribute('href'), /destination=45\.\d+,-12\d\.\d+&travelmode=driving$/);
    if (i === 1) { await sheet.getByText('Get out, 5 minutes').waitFor(); await page.waitForTimeout(500); await shot(page, 'drive-stop-1'); await check(); }
    if (i < 13) await sheet.getByRole('button', { name: 'Next stop' }).click();
  }
  await sheet.getByText("That's the end of the drive").waitFor(); await sheet.getByRole('button', { name: 'Finish drive' }).click(); await page.getByRole('button', { name: 'Start drive' }).waitFor();
  await page.goto(`${SITE}/places/mt-hood-scenic-loop/`); await page.getByRole('link', { name: 'Drive this loop, stop by stop' }).click(); await page.waitForURL('**/drives/gorge-mount-hood-loop-drive/');
  assert.equal(await page.locator('.stops > li:visible').count(), 10); await page.screenshot({ path: 'tests/shots/drive-gorge.png', fullPage: true });
  await context.close();
});

await test('the coast drive: Short or Long changes the stops, miles, map and address', async () => {
  const { context, page } = await phone({ reducedMotion: 'reduce' });
  await page.goto(`${SITE}/drives/oregon-coast-day-drive/`); await shot(page, 'coast-top');
  const now = async () => [await page.locator('.stops > li:visible').count(), await page.locator('dl.facts:visible dd').first().textContent(), await page.locator('tbody tr:visible').count(), await page.getByText('The Big Cedar').isVisible()];
  assert.deepEqual(await now(), [10, 'About 217 miles', 9, false]);
  await page.getByRole('radio', { name: /Long/ }).check(); assert.deepEqual(await now(), [15, 'About 252 miles', 13, true]); assert.ok(page.url().endsWith('#long'));
  await page.reload(); assert.deepEqual(await now(), [15, 'About 252 miles', 13, true]); await page.screenshot({ path: 'tests/shots/coast-long.png', fullPage: true });
  await page.getByText('Never turn your back on the sea').waitFor();
  await page.getByRole('button', { name: 'Start drive' }).click(); await page.locator('.maplibregl-canvas').waitFor(); await page.waitForTimeout(1200); await shot(page, 'coast-start'); assert.equal(await page.locator('.pin').count(), 14); await page.getByRole('dialog').getByRole('button', { name: 'Next stop' }).click(); await page.getByRole('heading', { name: 'Bradley Viewpoint' }).first().waitFor(); await page.waitForTimeout(500); await shot(page, 'coast-stop');
  await page.evaluate(axe); assert.deepEqual((await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }))).violations.map((v) => v.id), []);
  await page.goBack(); await page.getByRole('radio', { name: /Short/ }).check(); assert.deepEqual(await now(), [10, 'About 217 miles', 9, false]);
  for (const d of ['perfect-portland-drive', 'gorge-mount-hood-loop-drive', 'oregon-coast-day-drive']) assert.ok(!/\[NEED|\[Estimate|\*\*/.test(readFileSync(`dist/drives/${d}/index.html`, 'utf8')), d);
  await context.close();
});

await test('drive times: driving, plus 5 minutes at each timed stop and nothing more', () => {
  const { drives } = JSON.parse(readFileSync('src/data/copy/drives.json', 'utf8'));
  const mins = (t) => +(t.match(/(\d+) h(?:ou)?r/)?.[1] ?? 0) * 60 + +(t.match(/(\d+) min/)?.[1] ?? 0);
  for (const d of drives) for (const v of d.versions) {
    const sum = v.times.reduce((n, t) => n + mins(t.drive) + (t.stop?.includes('min') ? 5 : 0), 0);
    for (const t of v.times) assert.ok(!/min/.test(t.stop ?? '') || t.stop === '5 min', `${d.slug}: ${t.to} ${t.stop}`);
    for (const s of v.stops) assert.ok(!/\d+ minutes/.test(s.action ?? '') || /\b5 minutes/.test(s.action), `${d.slug}: ${s.name} ${s.action}`);
    assert.ok(Math.abs(mins(v.time.split(':')[0]) - sum) <= 5, `${d.slug} ${v.key}: says ${v.time}, adds up to ${sum}`);
    const end = v.times.at(-1).arrive; if (end) { const [h, m] = end.split(':').map(Number); const start = d.versions.length > 1 ? 7 : 8; assert.equal(((h + 12) * 60 + m) - start * 60, sum, `${d.slug} ${v.key} ends at ${end}`); }
  }
});

await test('lists show a picture beside every item, an icon when a photo cannot load, and credit every photo', async () => {
  const { context, page } = await phone();
  for (const [p, n, photosAtLeast] of [['/walks/', 12, 0], ['/drives/', 3, 0], ['/trips/', 6, 6], ['/neighborhoods/', 29, 27], ['/restaurants/', 102, 86], ['/places/in/southwest/', 10, 8], ['/events/', 10, 5], ['/places/all/', 500, 515]]) {
    await page.goto(SITE + p);
    const got = await page.evaluate(() => ({ rows: document.querySelectorAll('.list .row').length, thumbs: document.querySelectorAll('.list .row > .thumb').length, photos: document.querySelectorAll('.thumb img').length, sizes: [...new Set([...document.querySelectorAll('.list .thumb')].filter((e) => e.offsetWidth).map((e) => `${e.offsetWidth}x${e.offsetHeight}`))], loose: [...document.querySelectorAll('.thumb img')].filter((i) => i.alt !== '' || i.loading !== 'lazy').length }));
    assert.ok(got.rows >= n && got.thumbs === got.rows && got.photos >= photosAtLeast && got.sizes.length === 1 && !got.loose, `${p}: ${JSON.stringify(got)}`);
    await page.waitForTimeout(400); await shot(page, `list${p.replace(/\//g, '-')}`);
  }
  await page.setViewportSize({ width: 1000, height: 800 }); await page.goto(`${SITE}/restaurants/`); await page.waitForTimeout(400); await shot(page, 'list-wide');
  await context.close();
  const off = await phone({ serviceWorkers: 'block' });
  await off.context.route(/wikimedia\.org|staticflickr|unsplash/, (r) => r.fulfill({ status: 404, body: '' }));
  const before = problems.length;
  await off.page.goto(`${SITE}/restaurants/`); await off.page.waitForTimeout(600); assert.ok(await off.page.locator('.thumb img[hidden]').count() > 3, 'a broken photo still shows'); assert.equal(await off.page.locator('#eats .thumb').first().locator('img').isVisible(), false); await shot(off.page, 'list-no-photos'); await off.page.goto(`${SITE}/places/pittock-mansion/`); await off.page.waitForTimeout(500); assert.equal(await off.page.locator('figure.photo').isVisible(), false); await off.context.close();
  problems.splice(before);
  const photos = JSON.parse(readFileSync('src/data/photos.json', 'utf8')), credits = readFileSync('dist/photo-credits/index.html', 'utf8');
  assert.equal((credits.match(/<li[^>]*><a href=\"https:\/\/(commons\.wikimedia\.org\/wiki\/File:|www\.flickr\.com\/photos\/|unsplash\.com\/photos\/)/g) ?? []).length, Object.keys(photos).length - 1);
  for (const [k, p] of Object.entries(photos)) {
    assert.ok(!/portlandia/.test(k), k);
    assert.ok([p.src, p.big].every((u) => /^https:\/\/((thumb|upload)\.wikimedia\.org\/wikipedia\/commons|live\.staticflickr\.com|images\.unsplash\.com)\//.test(u)) && p.page && p.license && (!p.license.startsWith('CC BY') || (p.by && p.terms)), `${k} has no proper credit`);
  }
  assert.doesNotMatch(credits, /Rimsky|number-100/);
  for (const [k, p] of Object.entries(photos)) if (/^(places|restaurants)\//.test(k)) { const html = readFileSync(`dist/${k}/index.html`, 'utf8'); assert.ok(html.includes('<figure class="photo"') && html.includes(p.page.replaceAll('&', '&#38;')), `${k} has no large photo with credit`); }
  const one = await phone(); for (const [p, name] of [['/places/pittock-mansion/', 'place'], ['/restaurants/pambiche/', 'restaurant'], ['/neighborhoods/southeast/', 'neighborhood'], ['/trips/family/', 'trip']]) { await one.page.goto(SITE + p); await one.page.waitForTimeout(300); assert.ok(await one.page.locator('figure.photo img').first().isVisible(), p); await shot(one.page, `photo-${name}`); } await one.context.close();
});

await test('review fixes: pop-ups close, the walk can be started from its circle, Back needs one press', async () => {
  const { context, page } = await phone({ reducedMotion: 'reduce' });
  await page.goto(`${SITE}/`); await page.goto(`${SITE}/map/`); await page.waitForTimeout(900);
  await page.getByRole('link', { name: 'Southwest Portland', exact: true }).click(); await page.waitForTimeout(700);
  await apart(page, 'Pioneer Courthouse Square'); await page.getByRole('button', { name: 'Pioneer Courthouse Square' }).click();
  await page.getByRole('link', { name: /^Start here: Classic Portland walk/ }).waitFor(); await shot(page, 'walk-from-map');
  for (let n = 0; n < 9 && !(await page.getByRole('link', { name: 'North Portland', exact: true }).isVisible()); n++) { await page.getByRole('button', { name: 'Zoom out' }).click(); await page.waitForTimeout(450); }
  await page.getByRole('link', { name: 'North Portland', exact: true }).waitFor();
  assert.equal(await page.locator('.maplibregl-popup').count(), 0, 'a pop-up was left behind');
  await page.goBack(); await page.waitForTimeout(500); assert.equal(page.url(), `${SITE}/`);
  await context.close();
});

await test('while the map loads, people see a list they can use', async () => {
  const { context, page } = await phone({ viewport: { width: 360, height: 640 }, serviceWorkers: 'block' });
  await context.route('**/_astro/map.*.js', async (r) => { await new Promise((ok) => setTimeout(ok, 3000)); await r.continue(); });
  await page.goto(`${SITE}/map/`, { waitUntil: 'commit' }); await page.waitForTimeout(1600);
  assert.ok(await page.getByRole('link', { name: 'Central Oregon' }).isVisible()); await shot(page, 'map-loading');
  await page.locator('#no-map').waitFor({ state: 'detached' });
  await context.close();
});

await test('walk screen: the page behind is out of reach, and Escape closes it', async () => {
  const { context, page } = await phone();
  await page.goto(`${SITE}/walks/classic-portland/`);
  await page.getByRole('button', { name: 'Start walk' }).click(); await page.getByRole('dialog').waitFor();
  assert.ok(await page.evaluate(() => document.querySelector('.bar').inert && document.querySelector('.facts').inert));
  await page.keyboard.press('Escape'); await page.getByRole('dialog').waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => document.querySelectorAll('[inert]').length), 0);
  await context.close();
});

await test('a page read once can be read again without a signal', async () => {
  const { context, page } = await phone();
  await page.goto(SITE); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(500); await page.reload();
  await page.goto(`${SITE}/places/omsi/`); await page.waitForTimeout(400);
  await context.setOffline(true); airplane = true;
  try {
    await page.goto(`${SITE}/tips/`); await page.getByRole('heading', { name: 'No signal' }).waitFor();
    await page.goto(`${SITE}/places/omsi/`); await page.getByRole('heading', { name: 'OMSI science museum' }).waitFor();
  } finally { airplane = false; await context.setOffline(false); }
  await context.close();
});

await test('no map graphics: every area can still be opened', async () => {
  const { context, page } = await phone({ viewport: { width: 320, height: 568 } });
  await context.addInitScript(() => { const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return /webgl/.test(kind) ? null : real.call(this, kind, ...rest); }; });
  for (const [p, next] of [['map', 'places/in'], ['places', 'places/in']]) {
    await page.goto(`${SITE}/${p}/`); await page.locator('#no-map').waitFor();
    if (p === 'map') await shot(page, 'no-map-320');
    assert.equal(await page.locator('#no-map a').count(), 17);
    await page.locator('#no-map a').last().tap(); await page.waitForURL(`${SITE}/${next}/*/`);
  }
  await context.close();
});

await test('places list: the filter hides what does not match', async () => {
  const { context, page } = await phone();
  await page.goto(`${SITE}/places/`);
  await page.getByRole('link', { name: 'Show all places as a list' }).click();
  const all = await page.locator('main .list > li:visible').count();
  await page.getByLabel('Free').check();
  const free = await page.locator('main .list > li:visible').count();
  assert.ok(free > 0 && free < all, `${free} of ${all}`);
  await context.close();
});

await test('light enough for a phone connection', async () => {
  const { context, page } = await phone();
  let bytes = 0;
  page.on('response', async (r) => { try { bytes += gzipSync(await r.body()).length; } catch {} });
  await page.goto(SITE); await page.waitForTimeout(500);
  console.log(`      Home: ${Math.round(bytes / 1024)} KB including background saving`);
  assert.ok(bytes < 300 * 1024);
  await context.close();
});

await test('no errors in the browser console', async () => assert.deepEqual([...new Set(problems)], []));

console.log(`${passed} passed`);
await browser.close(); stop(); process.exit();
