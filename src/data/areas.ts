import copy from './copy/areas.json';
import type { LngLat } from '../lib/geo';
import type { Bounds } from '../lib/offline';

export interface Area {
  slug: string; name: string; full: string; kind: 'city' | 'region';
  label: LngLat; // where the button sits on the map
  anchor?: 'center' | 'left' | 'right' | 'top' | 'bottom';
  view: Bounds; // what the map shows after you pick it
  color: string; // the shape on the map
  pin?: string; // color of the circles for places here. Portland's show the city flag, set in global.css.
  text: string[]; trip?: string; sources: string[];
}
export const checked = '2026-12-24';
export const CITY: Bounds = [-122.86, 45.435, -122.47, 45.655];
export const REGION: Bounds = [-124.3, 43.45, -120.15, 46.7];

/** Regions from nearest to farthest by road, using the distances in the copy. Where a region is wide, it goes by the place most people visit: Salem and Silver Falls, Cannon Beach, Bend, Seattle, Pendleton, Ashland. */
export const OUTWARD = ['vancouver', 'gorge', 'wine-country', 'willamette-valley', 'mt-hood', 'coast', 'astoria', 'central-oregon', 'washington', 'eastern-oregon', 'southern-oregon'];

// The words come from the copywriter's batches, through scripts/import-copy.py.
const places: Omit<Area, 'text' | 'trip' | 'sources'>[] = [
  { slug: 'north', name: 'North', full: 'North Portland', kind: 'city', label: [-122.725, 45.597], view: [-122.79, 45.53, -122.66, 45.625], color: '#6cb8e6', },
  { slug: 'northeast', name: 'Northeast', full: 'Northeast Portland', kind: 'city', label: [-122.575, 45.557], view: [-122.67, 45.522, -122.55, 45.585], color: '#f6c431', },
  { slug: 'southeast', name: 'Southeast', full: 'Southeast Portland', kind: 'city', label: [-122.57, 45.49], view: [-122.672, 45.49, -122.6, 45.524], color: '#e8637f', },
  { slug: 'south', name: 'South', full: 'South Portland', kind: 'city', label: [-122.665, 45.443], anchor: 'left', view: [-122.69, 45.484, -122.66, 45.513], color: '#7d4fb0', },
  { slug: 'southwest', name: 'Southwest', full: 'Southwest Portland', kind: 'city', label: [-122.727, 45.49], view: [-122.725, 45.503, -122.667, 45.525], color: '#79b85a', },
  { slug: 'northwest', name: 'Northwest', full: 'Northwest Portland', kind: 'city', label: [-122.785, 45.56], view: [-122.745, 45.519, -122.667, 45.552], color: '#ee8a35', },
  { slug: 'vancouver', name: 'Vancouver, WA', full: 'Vancouver, Washington', kind: 'region', pin: '#6d3fc0', color: '#9a7be0', label: [-122.42, 46.1], view: [-122.71, 45.605, -122.61, 45.65], },
  { slug: 'gorge', name: 'The Gorge', full: 'Columbia River Gorge', kind: 'region', pin: '#c2510c', color: '#f0893a', label: [-121.45, 45.75], view: [-122.3, 45.5, -122.05, 45.64], },
  { slug: 'mt-hood', name: 'Mt. Hood', full: 'Mt. Hood', kind: 'region', pin: '#4a5568', color: '#8b9bb5', label: [-121.58, 45.31], view: [-121.85, 45.27, -121.6, 45.42], },
  { slug: 'astoria', name: 'Astoria', full: 'Astoria', kind: 'region', pin: '#c62828', color: '#e4575a', label: [-123.72, 46.15], view: [-123.9, 46.15, -123.76, 46.21], },
  { slug: 'coast', name: 'The Coast', full: 'Oregon Coast', kind: 'region', pin: '#00798c', color: '#35b3c2', label: [-124.14, 44.15], anchor: 'left', view: [-124.03, 45.85, -123.9, 45.93], },
  { slug: 'wine-country', name: 'Wine country', full: 'Wine country', kind: 'region', pin: '#a3195b', color: '#cf5596', label: [-123.2, 45.0], view: [-123.25, 45.18, -122.93, 45.33], },
  { slug: 'willamette-valley', name: 'Willamette Valley', full: 'Willamette Valley', kind: 'region', pin: '#8a6500', color: '#e3bd35', label: [-122.52, 44.61], view: [-123.1, 44.82, -122.6, 45.02], },
  { slug: 'central-oregon', name: 'Central Oregon', full: 'Central Oregon', kind: 'region', pin: '#7a4a21', color: '#b07a4a', label: [-121.2, 44.15], view: [-121.65, 43.9, -120.98, 44.43], },
  { slug: 'southern-oregon', name: 'Southern Oregon', full: 'Southern Oregon', kind: 'region', pin: '#a3123f', color: '#e58aa6', label: [-122.8, 43.48], view: [-123.5, 42.0, -122.0, 43.0] },
  { slug: 'eastern-oregon', name: 'Eastern Oregon', full: 'Eastern Oregon', kind: 'region', pin: '#5b5f00', color: '#c3c566', label: [-120.2, 44.95], anchor: 'right', view: [-118.95, 45.15, -117.05, 45.8] },
  { slug: 'washington', name: 'Washington', full: 'Washington', kind: 'region', pin: '#00606b', color: '#7cc0a8', label: [-122.45, 46.62], view: [-123.7, 46.65, -121.6, 48.05] },
];
const words: Record<string, { text: string[]; trip: string | null; sources: string[] }> = copy;
export const areas: Area[] = places.map((a) => {
  const w = words[a.slug];
  if (!w) throw new Error(`${a.full} has no introduction in src/data/copy/areas.json.`);
  return { ...a, text: w.text, trip: w.trip ?? undefined, sources: w.sources };
});
