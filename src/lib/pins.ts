import { neighborhoods } from '../data/neighborhoods';
import { walks } from '../data/walks';
import { areaOf } from './areas';
import { allPlaces } from './places';
export interface Pin { name: string; text: string; at: number[]; href: string; kind: 'walk' | 'place' | 'neighborhood'; area: string }
export const anchor = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');
export const placePins = async (): Promise<Pin[]> => (await allPlaces()).map((p) => ({ name: p.name, text: p.summary, at: p.at, href: `/places/${p.id}/`, kind: 'place', area: p.slug }));
export const walkPins = (): Pin[] => walks.map((w) => ({ name: `${w.title} walk`, text: `Starts here. ${w.distance}.`, at: w.stops[0].at, href: `/walks/${w.slug}/`, kind: 'walk', area: areaOf(w.title, w.stops[0].at) }));
export const neighborhoodPins = (): Pin[] => neighborhoods.map((n) => { const area = areaOf(n.name, n.at); return { name: n.name, text: n.text, at: n.at, href: `/neighborhoods/${area}/#${anchor(n.name)}`, kind: 'neighborhood', area }; });
