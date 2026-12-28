// Pages kept up to date by the people who run things. From the copywriter's hand-off.
export interface Link { label: string; url: string }
export const transitLive: Link[] = [
  { label: 'Plan a bus or MAX trip', url: 'https://trimet.org/planner' }, { label: 'Bus and MAX delays', url: 'https://trimet.org/alerts' }, { label: 'Streetcar times', url: 'https://portlandstreetcar.org' },
];
export const airportLive: Link[] = [
  { label: 'Flights at PDX', url: 'https://www.flypdx.com/Flights' }, { label: 'Parking at PDX', url: 'https://flypdx.com/parking' }, { label: 'Plan a bus or MAX trip', url: 'https://trimet.org/planner' },
];
export const eventsLive: Link[] = [
  { label: 'Events and festivals', url: 'https://www.travelportland.com/events/' }, { label: 'Moda Center and the Coliseum: concerts, Winterhawks and more', url: 'https://www.rosequarter.com/events' },
  { label: 'Theater and concerts downtown', url: 'https://www.portland5.com' }, { label: 'Trail Blazers games', url: 'https://www.nba.com/blazers/schedule' }, { label: 'Portland Fire games', url: 'https://fire.wnba.com/schedule' },
  { label: 'Timbers matches', url: 'https://www.timbers.com/schedule/matches' }, { label: 'Thorns matches', url: 'https://www.thorns.com/schedule' },
];
/** What to check before going to a place: roads, tides, closed trails or permits. */
export function beforeYouGo(p: { id: string; slug?: string; name: string; summary: string; setting: string; body?: string }): Link[] {
  const out: Link[] = [];
  if (p.id === 'multnomah-falls') out.push({ label: 'Parking permits at Multnomah Falls', url: 'https://www.fs.usda.gov/r06/columbiarivergorge/recreation/multnomah-falls' });
  if (p.id === 'forest-park') out.push({ label: 'City trail closures', url: 'https://www.portland.gov/parks/nature/trail-closures-and-delays' });
  if (['coast', 'astoria', 'washington'].includes(p.slug ?? '') && p.setting !== 'Indoors' && /\b(beach|beaches|tide|tides|tidepools?|surf)\b/i.test(`${p.name} ${p.summary} ${p.body ?? ''}`)) out.push({ label: 'Tide times', url: 'https://tidesandcurrents.noaa.gov' });
  if (['mt-hood', 'gorge'].includes(p.slug ?? '')) out.push({ label: 'Road conditions', url: 'https://www.tripcheck.com' });
  return out;
}
