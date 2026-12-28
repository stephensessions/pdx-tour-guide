import city from '../data/water-and-loos.json';
import { walks } from '../data/walks';
import { CITY, areas } from '../data/areas';
import { areaOf } from './areas';
import { metres, type LngLat } from './geo';
import { allPlaces } from './places';
import { restaurants } from './restaurants';
export interface Pin { name: string; text: string; at: number[]; href: string; kind: 'walk' | 'place' | 'restaurant' | 'bubbler' | 'loo'; area: string; /** Everything found in this circle, when that is more than `kind`. */ kinds?: string[]; also?: { href: string; text: string }[] }
export const anchor = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');
/** Things at the same spot share a circle, or one would hide the other. */
function share(pins: Pin[]): Pin[] {
  const out: Pin[] = [];
  for (const p of pins) {
    const same = out.find((o) => o.area === p.area && metres(o.at as LngLat, p.at as LngLat) < 40);
    if (same) same.kinds = [...new Set([...(same.kinds ?? [same.kind]), ...(p.kinds ?? [p.kind])])];
    if (same) (same.also ??= []).push({ href: p.href, text: p.kind === 'walk' ? `Start here: ${p.name}` : p.name }); else out.push(p);
  }
  return out;
}
// A place far outside the city but listed with one of its parts, such as Warrior Rock Lighthouse, would stretch that part's map. It shows in lists, with directions.
const farOut = (slug: string, [, y]: number[]) => areas.find((a) => a.slug === slug)?.kind === 'city' && (y > CITY[3] + 0.05 || y < CITY[1] - 0.05);
const places = async (): Promise<Pin[]> => (await allPlaces()).filter((p) => p.at && p.slug && !farOut(p.slug, p.at)).map((p) => ({ name: p.name, text: p.summary, at: p.at!, href: `/places/${p.id}/`, kind: p.eat ? 'restaurant' : 'place', ...(p.eat && { kinds: ['restaurant', 'place'] }), area: p.slug! }));
export const placePins = async () => share(await places());
const walkPins = (): Pin[] => walks.map((w) => ({ name: /walk|crawl/i.test(w.title) ? w.title : `${w.title} walk`, text: `Starts here. ${w.distance}.`, at: w.stops[0].at, href: `/walks/${w.slug}/`, kind: 'walk', area: areaOf(w.title, w.stops[0].at) }));
// Seven of the 99 are already on the map as places.
const eatPins = async (): Promise<Pin[]> => (await restaurants()).filter((r) => r.at && r.href.startsWith('/restaurants/')).map((r) => ({ name: r.name, text: r.summary, at: r.at!, href: r.href, kind: 'restaurant', area: r.slug }));
// Benson Bubblers and Portland Loos (Stephen's request, 2026-12-27).
const bubblerPins = (): Pin[] => city.bubblers.map((b) => ({
  name: `Benson Bubbler, ${b.name}`, at: b.at, href: '/places/benson-bubblers/', kind: 'bubbler', area: areaOf(b.name, b.at as LngLat),
  text: `Free drinking water. ${'count' in b ? 'Two fountains' : 'One fountain'}, ${b.bowls === 1 ? 'with a single bowl' : `with ${b.bowls === 4 ? 'four' : 'three'} bowls`}${'count' in b ? ' each' : ''}. Off at times in freezing or windy weather.`,
}));
const looPins = (): Pin[] => city.loos.map((l) => ({
  name: `Portland Loo, ${l.name}`, at: l.at, href: 'https://www.portland.gov/parks/loo', kind: 'loo', area: areaOf(l.name, l.at as LngLat),
  text: `Free public toilet. ${l.always ? 'Generally open day and night.' : 'Usually open during park hours. It may close for part of the year.'}`,
}));
/** Everything on the Portland map. Loos come before bubblers, so they get the room when it's tight. */
export const mapPins = async () => [...share([...(await places()), ...walkPins(), ...(await eatPins())]), ...looPins(), ...bubblerPins()];
