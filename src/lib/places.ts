import { getCollection } from 'astro:content';
import { areaOf } from './areas';
import type { LngLat } from './geo';
/** `slug` is the part of the map, or undefined for things found all over the city. With no pin, it's the part the copy names. */
export async function allPlaces() {
  return (await getCollection('places'))
    .sort((a, b) => a.data.order - b.data.order || a.data.name.localeCompare(b.data.name))
    .map((p) => ({ ...p.data, id: p.id, slug: p.data.at || p.data.region ? areaOf(p.data.name, (p.data.at ?? [0, 0]) as LngLat, p.data.region, p.data.part) : p.data.part }));
}
