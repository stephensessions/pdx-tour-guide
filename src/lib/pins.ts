import { neighborhoods } from '../data/neighborhoods';
import { walks } from '../data/walks';
import { areaOf } from './areas';
import { metres, type LngLat } from './geo';
import { allPlaces } from './places';
import { restaurants } from './restaurants';
export interface Pin { name: string; text: string; at: number[]; href: string; kind: 'walk' | 'place' | 'neighborhood' | 'restaurant'; area: string; also?: { href: string; text: string }[] }
export const anchor = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');
/** Things at the same spot share a circle, or one would hide the other. */
function share(pins: Pin[]): Pin[] {
  const out: Pin[] = [];
  for (const p of pins) {
    const same = out.find((o) => o.area === p.area && metres(o.at as LngLat, p.at as LngLat) < 40);
    if (same) (same.also ??= []).push({ href: p.href, text: p.kind === 'walk' ? `Start here: ${p.name}` : p.name }); else out.push(p);
  }
  return out;
}
const places = async (): Promise<Pin[]> => (await allPlaces()).filter((p) => p.at && p.slug).map((p) => ({ name: p.name, text: p.summary, at: p.at!, href: `/places/${p.id}/`, kind: 'place', area: p.slug! }));
export const placePins = async () => share(await places());
const walkPins = (): Pin[] => walks.map((w) => ({ name: /walk|crawl/i.test(w.title) ? w.title : `${w.title} walk`, text: `Starts here. ${w.distance}.`, at: w.stops[0].at, href: `/walks/${w.slug}/`, kind: 'walk', area: areaOf(w.title, w.stops[0].at) }));
export const neighborhoodPins = (): Pin[] => neighborhoods.map((n) => { const area = areaOf(n.name, n.at); return { name: n.name, text: n.sentence, at: n.at, href: `/neighborhoods/${area}/#${anchor(n.name)}`, kind: 'neighborhood', area }; });
// Seven of the 99 are already on the map as places.
const eatPins = async (): Promise<Pin[]> => (await restaurants()).filter((r) => r.at && r.href.startsWith('/restaurants/')).map((r) => ({ name: r.name, text: r.summary, at: r.at!, href: r.href, kind: 'restaurant', area: r.slug }));
/** Places, walk starts and restaurants together. */
export const mapPins = async () => share([...(await places()), ...walkPins(), ...(await eatPins())]);
