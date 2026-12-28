import { getCollection } from 'astro:content';
import { areaOf } from './areas';
import type { LngLat } from './geo';
import { allPlaces } from './places';
export const ERAS = { classic: 'Classics, open before 2000', established: 'Open since 2000 to 2019', newer: 'Newer, open since 2020' };
export const SURPRISE = 'number-100';
/** The 99, by name. Seven of them are also Don't-miss places, so their pages are under /places/. The 100th is a surprise and is left out. */
export async function restaurants() {
  const own = (await getCollection('restaurants')).filter((r) => !r.data.surprise).map(({ id, data: r }) => ({ ...r, id, food: r.food!, href: `/restaurants/${id}/`, slug: r.at ? areaOf(r.name, r.at as LngLat, undefined, r.part) : r.part }));
  const also = (await allPlaces()).filter((p) => p.eat).map((p) => ({ ...p.eat!, id: p.id, name: p.name, summary: p.summary, at: p.at, area: p.area, href: `/places/${p.id}/`, slug: p.slug! }));
  const all = [...own, ...also].sort((a, b) => a.name.replace(/^The /, '').localeCompare(b.name.replace(/^The /, '')));
  if (all.length !== 99) throw new Error(`The section is called Top 99, but it has ${all.length}.`);
  return all;
}
