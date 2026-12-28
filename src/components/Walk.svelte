<script lang="ts">
  import { onMount, tick } from 'svelte';
  import type { Map as MapLibre, Marker } from 'maplibre-gl';
  import { friendly, metres, type LngLat } from '../lib/geo';
  import { downloadWalk, isWalkSaved, type Bounds } from '../lib/offline';

  interface Stop { name: string; at: LngLat; story: string[]; look?: string | null; next?: string | null; label?: string; action?: string | null; see?: string | null; know?: string | null }
  interface Tour { slug: string; title: string; route: LngLat[]; stops: Stop[]; bounds?: Bounds }
  // A drive has a safety line. It uses this same screen, without a map download, because its area is too big to keep on a phone.
  let { walk, safety }: { walk: Tour; safety?: string } = $props();
  const drive = $derived(!!safety);
  const word = $derived(drive ? 'drive' : 'walk');

  let walking = $state(false);
  let index = $state(0);
  let me = $state<LngLat | null>(null);
  let location = $state<'idle' | 'asking' | 'on' | 'off' | 'weak'>('idle');
  let mapProblem = $state(false);
  let online = $state(true);
  let save = $state<'checking' | 'no' | 'busy' | 'yes' | 'failed'>('checking');
  let percent = $state(0);
  let open = $state(true);
  let follow = $state(false);

  let mapBox = $state<HTMLDivElement>();
  let heading = $state<HTMLHeadingElement>();
  let startButton = $state<HTMLButtonElement>();
  let map: MapLibre | undefined;
  let pins: Marker[] = [];
  let dot: Marker | undefined;
  let watch: number | undefined;
  let lock: WakeLockSentinel | undefined;
  let lib: typeof import('../lib/map') | undefined;

  const stop = $derived(walk.stops[index]);
  const last = $derived(index === walk.stops.length - 1);
  const away = $derived(me ? metres(me, stop.at) : null);
  const here = $derived(away !== null && away < (drive ? 150 : 35));
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  onMount(() => {
    online = navigator.onLine;
    const net = () => (online = navigator.onLine);
    addEventListener('online', net);
    addEventListener('offline', net);
    const awake = () => { if (walking && document.visibilityState === 'visible') keepScreenOn(); };
    document.addEventListener('visibilitychange', awake);
    const back = () => { if (walking) close(); };
    addEventListener('popstate', back);
    if (!drive) isWalkSaved(walk.slug).then((yes) => (save = yes ? 'yes' : 'no'));
    try { index = Math.min(Number(sessionStorage.getItem(`stop-${walk.slug}`)) || 0, walk.stops.length - 1); } catch { /* start at the first stop */ }
    return () => { removeEventListener('online', net); removeEventListener('offline', net); removeEventListener('popstate', back); document.removeEventListener('visibilitychange', awake); close(); };
  });

  async function keepScreenOn() { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* the phone may refuse on low battery */ } }

  // While the walk fills the screen, keep the page behind it out of reach of the Tab key and screen readers.
  const behind = (away: boolean) => document.querySelectorAll<HTMLElement>('.skip, .bar, #main > :not([data-tour]), [data-tour] > .actions').forEach((el) => (el.inert = away));
  const escape = (e: KeyboardEvent) => { if (e.key === 'Escape' && walking) history.back(); };

  async function start() {
    walking = true;
    behind(true);
    history.pushState({ walking: true }, '');
    document.documentElement.style.overflow = 'hidden';
    keepScreenOn();
    findMe();
    await tick();
    heading?.focus();
    try {
      lib = await import('../lib/map');
      if (!mapBox) return;
      map = lib.createMap(mapBox, { center: stop.at, zoom: 15, ...(drive && { minZoom: 6 }) });
      map.on('error', (e) => { console.warn('Map:', e.error?.message); mapProblem = true; });
      map.on('idle', () => { if (mapProblem && navigator.onLine && map?.areTilesLoaded()) mapProblem = false; });
      map.on('dragstart', () => (follow = false));
      map.on('load', () => {
        map!.addSource('route', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: walk.route } } });
        map!.addLayer({ id: 'route-edge', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 9 } });
        map!.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#a33e2b', 'line-width': 5 } });
      });
      const loop = drive && metres(walk.stops[0].at, walk.stops[walk.stops.length - 1].at) < 40; // the finish is the start, so one pin will do
      pins = walk.stops.slice(0, loop ? -1 : undefined).map((s, i) => {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'pin walk';
        el.textContent = drive ? (s.label!.match(/\d+/)?.[0] ?? s.label![0]) : `${i + 1}`;
        el.setAttribute('aria-label', `${s.label ?? `Stop ${i + 1}`}: ${s.name}`);
        el.onclick = () => go(i);
        return new lib!.Marker({ element: el }).setLngLat(s.at).addTo(map!);
      });
      showStop();
      showMe();
    } catch { mapProblem = true; }
  }

  function close() {
    if (!walking) return;
    walking = false;
    behind(false);
    if (watch !== undefined) navigator.geolocation.clearWatch(watch);
    watch = undefined; me = null; location = 'idle'; dot = undefined; pins = [];
    lock?.release().catch(() => {}); lock = undefined;
    map?.remove(); map = undefined;
    document.documentElement.style.overflow = '';
    tick().then(() => startButton?.focus());
  }

  function go(i: number) {
    index = i; open = true; follow = false;
    try { sessionStorage.setItem(`stop-${walk.slug}`, `${i}`); } catch { /* fine */ }
    showStop();
    tick().then(() => heading?.focus());
  }

  // Frame the stretch from the previous stop to this one.
  function showStop() {
    pins.forEach((p, i) => p.getElement().classList.toggle('now', i === index));
    if (!map || !lib) return;
    if (drive && index === 0) { // the whole drive first
      const all = walk.route.reduce((b, p) => b.extend(p), new lib!.LngLatBounds(stop.at, stop.at));
      map.fitBounds(all, { padding: { top: 70, bottom: 30, left: 30, right: 30 }, animate: !calm() });
      return;
    }
    const from = walk.stops[Math.max(0, index - 1)].at;
    const box = new lib.LngLatBounds(stop.at, stop.at).extend(from);
    map.fitBounds(box, { padding: { top: 90, bottom: 50, left: 45, right: 45 }, maxZoom: drive ? 15 : 16.5, animate: !calm() });
  }

  function findMe() {
    if (!navigator.geolocation) { location = 'off'; return; }
    if (watch !== undefined) navigator.geolocation.clearWatch(watch);
    location = 'asking';
    watch = navigator.geolocation.watchPosition(
      ({ coords }) => { me = [coords.longitude, coords.latitude]; location = coords.accuracy > 100 ? 'weak' : 'on'; showMe(); },
      (e) => { location = e.code === e.PERMISSION_DENIED ? 'off' : 'weak'; },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
  }
  function showMe() {
    if (!me || !map || !lib) return;
    if (!dot) {
      const el = document.createElement('div');
      el.className = 'me';
      el.setAttribute('role', 'img');
      el.setAttribute('aria-label', 'You are here');
      dot = new lib.Marker({ element: el }).setLngLat(me).addTo(map);
    } else dot.setLngLat(me);
    if (follow) map.easeTo({ center: me, animate: !calm() });
  }
  function centerOnMe() {
    if (!me) { findMe(); return; }
    follow = true;
    map?.easeTo({ center: me, zoom: 17, animate: !calm() });
  }

  async function saveWalk() {
    save = 'busy'; percent = 0;
    try { await downloadWalk(walk as Parameters<typeof downloadWalk>[0], (d, t) => (percent = Math.round((d / t) * 100))); save = 'yes'; } catch { save = 'failed'; }
  }
</script>

<div class="actions">
  <button class="button" bind:this={startButton} onclick={start}>{index > 0 ? `Continue at ${(stop.label ?? `stop ${index + 1}`).toLowerCase()}` : `Start ${word}`}</button>
  {#if drive}
    <p class="quiet">The map needs a signal. The stops and stories on this page work without one, once you've opened it.</p>
  {:else if save === 'yes'}
    <p class="saved" role="status">Downloaded. This walk works without a signal.</p>
  {:else if save === 'busy'}
    <p class="saved" role="status">Downloading… {percent}%</p>
  {:else}
    <button class="button plain" onclick={saveWalk} disabled={save === 'checking'}>Download this walk</button>
  {/if}
  {#if save === 'failed'}<p class="saved" role="alert">The download did not finish. Check your connection and free space, then try again.</p>{/if}
  {#if save === 'yes' && !drive}<p class="quiet">On an iPhone, add this guide to your home screen, then open it there and download the walk again. Safari can clear downloads after a week without a visit.</p>{/if}
</div>

<svelte:window onkeydown={escape} />
{#if walking}
  <div class="player" role="dialog" aria-modal="true" aria-label={walk.title}>
    <div class="map">
      <div class="canvas" bind:this={mapBox}></div>
      <button class="chip close" onclick={() => history.back()}>End {word}</button>
      <button class="chip me-button" onclick={centerOnMe}>{location === 'off' ? 'Turn on location' : 'Find me'}</button>
      {#if mapProblem}
        <p class="note" role="status">{online ? 'Part of the map did not load. The stops still work.' : 'No signal. The map may be blank, but the stops still work.'}</p>
      {/if}
    </div>
    <section class="sheet" class:open>
      <div class="top">
        <div>
          <p class="where" role="status">
            {#if drive}{stop.label}{#if stop.action}. {stop.action}{/if}{:else}Stop {index + 1} of {walk.stops.length}{/if}{#if here}. <strong>You're here</strong>{:else if away !== null}. {friendly(away)} away{/if}
          </p>
          <h2 bind:this={heading} tabindex="-1">{stop.name}</h2>
        </div>
        <button class="toggle" aria-expanded={open} onclick={() => { open = !open; setTimeout(() => map?.resize(), 0); }}>{open ? 'Bigger map' : 'Read story'}</button>
      </div>
      {#if open}
        <div class="story">
          {#if safety}<p class="quiet">{safety}</p>{/if}
          {#each stop.story as t}<p>{t}</p>{/each}
          {#if stop.know}<p class="next"><strong>Good to know:</strong> {stop.know}</p>{/if}
          {#if stop.look}<p><strong>Look for:</strong> {stop.look}</p>{/if}
          {#if stop.next}<p class="next"><strong>Next:</strong> {stop.next}</p>{/if}
          {#if stop.see}<p><strong>See from the car:</strong> {stop.see}</p>{/if}
          {#if drive}<p><a class="to" href={`https://www.google.com/maps/dir/?api=1&destination=${stop.at[1]},${stop.at[0]}&travelmode=driving`}>Get directions to this stop</a></p>{/if}
          {#if last}<p class="next">That's the end of the {word}. <a href="/trivia/">Try the trivia</a> and see what stuck.</p>{/if}
          {#if location === 'off'}<p class="quiet">Location is off. Use "Next stop" as you go, or allow location in your browser settings.</p>{/if}
          {#if location === 'weak'}<p class="quiet">Your location is not exact right now. Tall buildings can cause this.</p>{/if}
        </div>
      {/if}
      <div class="step">
        <button class="button plain" disabled={index === 0} onclick={() => go(index - 1)}>Back</button>
        {#if last}
          <button class="button" onclick={() => { try { sessionStorage.removeItem(`stop-${walk.slug}`); } catch {} index = 0; history.back(); }}>Finish {word}</button>
        {:else}
          <button class="button" onclick={() => go(index + 1)}>Next stop</button>
        {/if}
      </div>
    </section>
  </div>
{/if}

<style>
  .actions { display: grid; gap: 0.625rem; }
  .saved { font-weight: 700; color: var(--bridge); }
  .player { position: fixed; inset: 0; z-index: 8; display: flex; flex-direction: column; background: var(--paper); }
  .map { position: relative; flex: 1; min-height: 34%; }
  .canvas { position: absolute; inset: 0; }
  .chip { position: absolute; z-index: 2; top: calc(0.75rem + env(safe-area-inset-top)); min-height: 2.75rem; padding: 0.25rem 0.875rem; border: 1px solid var(--line); border-radius: 4px; background: var(--card); color: var(--bridge); font-weight: 700; font-size: var(--small); }
  .close { left: 0.75rem; } .me-button { right: 0.75rem; }
  .note { position: absolute; z-index: 2; left: 0.75rem; right: 0.75rem; top: calc(4rem + env(safe-area-inset-top)); background: var(--sign); border-radius: 4px; padding: 0.625rem 0.875rem; font-size: var(--small); }
  .sheet { background: var(--card); border-top: 3px solid var(--bridge); padding: 0.75rem 1rem calc(0.75rem + env(safe-area-inset-bottom)); display: flex; flex-direction: column; max-height: 62%; width: 100%; max-width: 42rem; margin: 0 auto; }
  .top { display: flex; justify-content: space-between; gap: 1rem; align-items: flex-start; }
  .where { font-size: var(--small); color: var(--soft); } .where strong { color: var(--brick); }
  .sheet h2:focus { outline: none; }
  .toggle { flex: none; min-height: 2.75rem; border: 0; background: none; color: var(--river); font-weight: 700; font-size: var(--small); text-decoration: underline; text-underline-offset: 0.15em; padding: 0; }
  .story { overflow-y: auto; margin-top: 0.5rem; } .story p + p { margin-top: 0.625rem; }
  .to { display: inline-block; padding: 0.5rem 0; font-weight: 700; }
  .next { border-left: 4px solid var(--sign); padding-left: 0.75rem; }
  .step { display: grid; grid-template-columns: 1fr 2fr; gap: 0.625rem; padding-top: 0.75rem; }
  @media (orientation: landscape) and (max-height: 540px) {
    .player { flex-direction: row; } .sheet { max-height: none; width: 50%; margin: 0; border-top: 0; border-left: 3px solid var(--bridge); } .story { flex: 1; }
  }
</style>
