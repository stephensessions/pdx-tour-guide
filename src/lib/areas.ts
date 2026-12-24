import parts from '../data/portland-parts.json';
import { areas } from '../data/areas';
import { inside, type LngLat } from './geo';

/** Which part of the map a point belongs to. City parts come from the city's own boundaries. Anything outside must name its region. */
export function areaOf(name: string, at: LngLat, region?: string): string {
  const part = parts.features.find((f) => inside(at, f.geometry.coordinates[0] as LngLat[]))?.properties.slug;
  const slug = region ?? part;
  if (!slug || !areas.some((a) => a.slug === slug)) throw new Error(`${name} is outside Portland. Give it a region from src/data/areas.ts.`);
  if (region && part) throw new Error(`${name} is inside Portland (${part}), so it should not have a region.`);
  return slug;
}
