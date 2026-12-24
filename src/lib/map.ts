import { addProtocol, AttributionControl, Map as MapLibre, setWorkerUrl, type StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import landmarks from '../data/landmark-lines.json';
import { loadMapFile, TILE_MAX_ZOOM } from './offline';

setWorkerUrl(workerUrl);
addProtocol('pdx', async ({ url }, abort) => ({ data: await loadMapFile(url, abort.signal) }));

const name = ['coalesce', ['get', 'name_en'], ['get', 'name']] as any;
const road = (z13: number, z19: number) => ['interpolate', ['exponential', 1.5], ['zoom'], 11, z13 / 3, 13, z13, 19, z19] as any;
const cls = (...c: string[]) => ['match', ['get', 'class'], c, true, false] as any;
// Zoomed out, the map service drops short pieces of these, so stored lines are used. Up close, its exact ones are.
const NEAR = 12;
const FAR = 8.7;
const widths = (...stops: number[]) => ['interpolate', ['linear'], ['zoom'], ...stops] as any;
// The landmarks people steer by (Stephen's request): two rivers in blue, three freeways in black.
const bigRivers = ['match', ['get', 'name'], ['Willamette River', 'Columbia River'], true, false] as any;
const bigFreeways = ['all', ['==', ['get', 'network'], 'us-interstate'], ['match', ['get', 'ref'], ['5', '405', '84'], true, false]] as any;
const halo = { 'text-halo-color': '#f7f9f8', 'text-halo-width': 1.6 };

const style: StyleSpecification = {
  version: 8,
  glyphs: 'pdx://font/{fontstack}/{range}',
  sources: { map: { type: 'vector', tiles: ['pdx://tile/{z}/{x}/{y}'], minzoom: 0, maxzoom: TILE_MAX_ZOOM },
    landmarks: { type: 'geojson', data: { type: 'FeatureCollection', features: landmarks.features } as any },
  },
  layers: [
    { id: 'land', type: 'background', paint: { 'background-color': '#eef2f0' } },
    { id: 'woods', type: 'fill', source: 'map', 'source-layer': 'landcover', filter: cls('wood', 'grass'), paint: { 'fill-color': '#cfe0c8' } },
    { id: 'parks', type: 'fill', source: 'map', 'source-layer': 'park', paint: { 'fill-color': '#cfe0c8', 'fill-opacity': 0.7 } },
    { id: 'water', type: 'fill', source: 'map', 'source-layer': 'water', filter: ['!=', ['get', 'brunnel'], 'tunnel'], paint: { 'fill-color': '#a9cbdc' } },
    { id: 'streams', type: 'line', source: 'map', 'source-layer': 'waterway', paint: { 'line-color': '#a9cbdc', 'line-width': 1.2 } },
    { id: 'buildings', type: 'fill', source: 'map', 'source-layer': 'building', minzoom: 14, paint: { 'fill-color': '#dde3e0', 'fill-outline-color': '#cbd3cf' } },
    { id: 'paths', type: 'line', source: 'map', 'source-layer': 'transportation', minzoom: 14, filter: cls('path'), paint: { 'line-color': '#b3a58e', 'line-width': 1.4, 'line-dasharray': [2, 1.5] } },
    { id: 'streets', type: 'line', source: 'map', 'source-layer': 'transportation', minzoom: 12, filter: cls('minor', 'service', 'track'), layout: { 'line-cap': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': road(1.5, 20) } },
    { id: 'main-streets', type: 'line', source: 'map', 'source-layer': 'transportation', minzoom: 9, filter: cls('primary', 'secondary', 'tertiary', 'trunk'), layout: { 'line-cap': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': road(4, 28) } },
    { id: 'freeways', type: 'line', source: 'map', 'source-layer': 'transportation', filter: cls('motorway'), paint: { 'line-color': '#f3dfa9', 'line-width': road(5, 32) } },
    { id: 'rail', type: 'line', source: 'map', 'source-layer': 'transportation', minzoom: 13, filter: cls('rail', 'transit'), paint: { 'line-color': '#8d9a95', 'line-width': 1.2, 'line-dasharray': [4, 2] } },
    { id: 'far-rivers', type: 'line', source: 'landmarks', maxzoom: NEAR, filter: ['all', ['==', ['geometry-type'], 'LineString'], ['==', ['get', 'kind'], 'river']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#1f6fb5', 'line-width': widths(6, 4, 9, 7, 12, 11, 16, 24) } },
    { id: 'far-freeways', type: 'line', source: 'landmarks', maxzoom: NEAR, filter: ['all', ['==', ['geometry-type'], 'LineString'], ['==', ['get', 'kind'], 'freeway']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#111111', 'line-width': widths(6, 1.5, 9, 2.5, 12, 4, 16, 10) } },
    // The map service leaves I-5 off the Marquam Bridge at this one zoom level.
    { id: 'marquam', type: 'line', source: 'landmarks', minzoom: NEAR, maxzoom: 13, filter: ['==', ['get', 'kind'], 'bridge'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#111111', 'line-width': 5 } },
    { id: 'big-rivers', type: 'line', source: 'map', 'source-layer': 'waterway', minzoom: NEAR, filter: bigRivers, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#1f6fb5', 'line-width': widths(6, 4, 9, 7, 12, 11, 16, 24) } },
    { id: 'big-freeways', type: 'line', source: 'map', 'source-layer': 'transportation_name', minzoom: NEAR, filter: bigFreeways, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#111111', 'line-width': widths(6, 1.5, 9, 2.5, 12, 4, 16, 10) } },
    ...(['line', 'point'] as const).map((placement) => ({
      id: `river-names-${placement}`, type: 'symbol' as const, source: 'map', 'source-layer': 'water_name',
      filter: ['match', ['geometry-type'], placement === 'line' ? ['LineString', 'MultiLineString'] : ['Point', 'MultiPoint'], true, false] as any,
      layout: { 'symbol-placement': placement, 'text-field': name, 'text-font': ['Noto Sans Italic'], 'text-size': 14, 'text-letter-spacing': 0.1 },
      paint: { 'text-color': '#2b5f7a', 'text-halo-color': '#cfe3ec', 'text-halo-width': 1.2 },
    })),
    { id: 'street-names', type: 'symbol', source: 'map', 'source-layer': 'transportation_name', minzoom: 14, layout: { 'symbol-placement': 'line', 'text-field': name, 'text-font': ['Noto Sans Regular'], 'text-size': ['interpolate', ['linear'], ['zoom'], 14, 11, 18, 15] }, paint: { 'text-color': '#3c4a45', ...halo } },
    { id: 'place-names', type: 'symbol', source: 'map', 'source-layer': 'place', maxzoom: 15, filter: cls('city', 'town', 'suburb', 'neighbourhood', 'quarter'), layout: { 'text-field': name, 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-max-width': 8 }, paint: { 'text-color': '#17483a', ...halo } },
    { id: 'big-river-names', type: 'symbol', source: 'map', 'source-layer': 'waterway', minzoom: NEAR, filter: bigRivers, layout: { 'symbol-placement': 'line', 'symbol-spacing': 260, 'text-field': name, 'text-font': ['Noto Sans Bold'], 'text-size': widths(8, 13, 14, 17), 'text-max-angle': 40, 'text-letter-spacing': 0.08 }, paint: { 'text-color': '#0f4a80', 'text-halo-color': '#ffffff', 'text-halo-width': 2.5 } },
    { id: 'big-freeway-names', type: 'symbol', source: 'map', 'source-layer': 'transportation_name', minzoom: NEAR, filter: bigFreeways, layout: { 'symbol-placement': 'line', 'symbol-spacing': 220, 'text-rotation-alignment': 'viewport', 'text-field': ['concat', 'I-', ['get', 'ref']], 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-padding': 6 }, paint: { 'text-color': '#ffffff', 'text-halo-color': '#111111', 'text-halo-width': 3 } },
    ...[true, false].map((far) => ({
      id: far ? 'far-names' : 'city-names', type: 'symbol' as const, source: 'landmarks', ...(far ? { maxzoom: FAR } : { minzoom: FAR, maxzoom: NEAR }),
      filter: ['all', ['==', ['geometry-type'], 'Point'], ['==', ['get', 'far'], far]] as any,
      layout: { 'text-field': ['get', 'name'] as any, 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-letter-spacing': 0.04, 'text-max-width': 20, 'text-allow-overlap': true },
      paint: { 'text-color': ['match', ['get', 'kind'], 'river', '#0f4a80', '#ffffff'] as any, 'text-halo-color': ['match', ['get', 'kind'], 'river', '#ffffff', '#111111'] as any, 'text-halo-width': 3 },
    })),
  ],
};

export function createMap(container: HTMLElement, options: { center: [number, number]; zoom: number; minZoom?: number }) {
  const map = new MapLibre({
    container, style, minZoom: 9, ...options, maxZoom: 19, attributionControl: false,
    pitchWithRotate: false, dragRotate: false, touchPitch: false,
  });
  map.touchZoomRotate.disableRotation();
  map.addControl(new AttributionControl({
    compact: false,
    customAttribution: '<a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }));
  return map;
}
export { Marker, LngLatBounds, NavigationControl, Popup } from 'maplibre-gl';
