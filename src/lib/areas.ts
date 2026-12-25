import parts from '../data/portland-parts.json';
import { areas } from '../data/areas';
import { inside, type LngLat } from './geo';

/** Which part of the map a point belongs to. City parts come from the city's own boundaries. Anything outside must name its region, and a named region wins, as for a bridge that starts in Portland. `part` is the copy's own word for the part of town, for a place just over the city line. */
export function areaOf(name: string, at: LngLat, region?: string, part?: string): string {
  const inCity = parts.features.find((f) => inside(at, f.geometry.coordinates[0] as LngLat[]))?.properties.slug;
  const slug = region ?? inCity ?? part;
  if (!slug || !areas.some((a) => a.slug === slug)) throw new Error(`${name} is outside Portland. Give it a region from src/data/areas.ts.`);
  return slug;
}
