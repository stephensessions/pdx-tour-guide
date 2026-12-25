// The words come from the copywriter's batches, through scripts/import-copy.py. The lines are in routes/.
import copy from './copy/walks.json';
import type { LngLat } from '../lib/geo';
import type { Bounds } from '../lib/offline';

export interface Stop { name: string; at: LngLat; story: string[]; look?: string | null; next?: string | null; where?: string | null; sources: string[] }
export interface Walk {
  slug: string; title: string; summary: string; distance: string; time: string; hills: string; ground: string;
  start: string; end: string; rest?: string | null; before?: string | null; goodFor?: string | null; checked: string; walkedInPerson: boolean;
  bounds: Bounds; route: LngLat[]; stops: Stop[];
}
type Route = { properties: { metres: number }; geometry: { coordinates: LngLat[] } };
const routes = import.meta.glob<Route>('./routes/*.json', { eager: true, import: 'default' });
const pad = 0.008; // about half a mile of extra map around a downloaded walk

export const walks: Walk[] = (copy as unknown as Omit<Walk, 'distance' | 'walkedInPerson' | 'bounds' | 'route'>[]).map((w) => {
  const found = routes[`./routes/${w.slug}.json`];
  if (!found) throw new Error(`The walk ${w.slug} has no route in src/data/routes.`);
  const route = found.geometry.coordinates;
  const lons = [...route, ...w.stops.map((s) => s.at)].map((p) => p[0]);
  const lats = [...route, ...w.stops.map((s) => s.at)].map((p) => p[1]);
  return {
    ...w, route,
    distance: `${Math.round((found.properties.metres / 1609.34) * 4) / 4} miles`,
    walkedInPerson: false,
    bounds: [Math.min(...lons) - pad, Math.min(...lats) - pad, Math.max(...lons) + pad, Math.max(...lats) + pad],
  };
});
