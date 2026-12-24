import { getCollection } from 'astro:content';
import { areaOf } from './areas';
export async function allPlaces() {
  return (await getCollection('places')).sort((a, b) => a.data.order - b.data.order).map((p) => ({ ...p.data, id: p.id, slug: areaOf(p.data.name, p.data.at as [number, number], p.data.region) }));
}
