// The words come from the copywriter's batches, through scripts/import-copy.py. The lines are in drive-routes.json.
import copy from './copy/drives.json';
import lines from './drive-routes.json';
import { neighborhoods } from './neighborhoods';
import { areaOf } from '../lib/areas';
import { anchor } from '../lib/pins';
import { allPlaces } from '../lib/places';
import type { LngLat } from '../lib/geo';
import type { Bounds } from '../lib/offline';

export interface DriveStop {
  label: string; name: string; action?: string | null; at: LngLat; story: string[]; look?: string | null; next?: string | null; see?: string | null; know?: string | null; where?: string | null;
  links: string[]; more: { href: string; text: string }[];
}
export interface Leg { to: string; miles: string; drive: string; arrive?: string | null; stop?: string | null }
export interface Version { key: string; name?: string | null; distance: string; time: string; total?: string; home?: string; times: Leg[]; stops: DriveStop[]; route: LngLat[]; bounds: Bounds }
export interface Drive {
  slug: string; title: string; summary: string; start: string; end: string; out?: string | null; rest?: string | null; goodFor?: string | null; clock?: string | null; intro: string[]; before: string[][];
  versions: Version[]; choose?: string[][] | null; more: { add: string; time: string; note?: string | null; only?: string | null; links: string[] }[]; less: string[][];
}
export const { intro, note } = copy;
// The part of the note that matters at every stop.
export const safety = note.match(/Set your directions[^.]*\./)![0];

const places = Object.fromEntries((await allPlaces()).map((p) => [p.id, p.name]));
// Two stops are covered by a neighborhood guide instead of a place page.
const HOODS: Record<string, string> = { "Ladd's Addition": "Ladd's Addition", 'North Mississippi Avenue': 'Mississippi' };
export const pageFor = (id: string) => (places[id] ? [{ href: `/places/${id}/`, text: places[id] }] : []);
const hood = (stop: string) => neighborhoods.filter((n) => n.name === HOODS[stop]).map((n) => ({ href: `/neighborhoods/${areaOf(n.name, n.at)}/#${anchor(n.name)}`, text: `${n.name} neighborhood guide` }));

export const drives: Drive[] = (copy.drives as unknown as Drive[]).map((d) => ({
  ...d,
  versions: d.versions.map((v) => {
    const route = (lines as unknown as Record<string, LngLat[]>)[v.key ? `${d.slug}-${v.key}` : d.slug];
    if (!route) throw new Error(`The drive ${d.slug} has no line in src/data/drive-routes.json.`);
    const xs = route.map((p) => p[0]), ys = route.map((p) => p[1]);
    return { ...v, route, bounds: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], stops: v.stops.map((s) => ({ ...s, more: [...s.links.flatMap(pageFor), ...hood(s.name)] })) };
  }),
}));
export const directions = ([lon, lat]: LngLat) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&travelmode=driving`;
