import { neighborhoods } from '../data/neighborhoods';
import { areaOf } from './areas';
import { anchor } from './pins';
import { allPlaces } from './places';
/** Turns "powells-city-of-books" or "neighborhood:st-johns" into a name and an address. Stops the build if there is no such entry. */
export async function stopLinks() {
  const places = Object.fromEntries((await allPlaces()).map((p) => [p.id, { name: p.name, href: `/places/${p.id}/`, text: p.summary }]));
  const hoods = Object.fromEntries(neighborhoods.map((n) => [`neighborhood:${anchor(n.name)}`, { name: n.name, href: `/neighborhoods/${areaOf(n.name, n.at)}/#${anchor(n.name)}`, text: n.sentence }]));
  return (slug: string) => {
    const found = places[slug] ?? hoods[slug];
    if (!found) throw new Error(`Nothing in the guide is called ${slug}.`);
    return found;
  };
}
