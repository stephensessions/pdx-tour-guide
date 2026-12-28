// The perennial calendar. An event is shown only when it has confirmed dates.
// `usual` is a reminder for us and is never shown to visitors.
export interface PdxEvent {
  name: string; usual: string; where: string; about: string; free?: boolean; url: string;
  dates: { start: string; end: string; note?: string } | null;
  checked: string; note?: string;
  /** A picture from src/data/photos.json. */
  photo?: string;
}
export const events: PdxEvent[] = [
  { photo: 'places/zoolights', name: 'ZooLights at the Oregon Zoo', usual: 'Late November to early January', where: 'Oregon Zoo, Washington Park', about: 'Evening light displays around the zoo. The park calendar lists December 24 and 26, so check for later nights.', url: 'https://www.explorewashingtonpark.org/events', dates: { start: '2026-12-24', end: '2026-12-26', note: '4:30 to 10 p.m., not on December 25' }, checked: '2026-12-23', note: 'Confirm the closing night and extend the end date.' },
  { name: 'Portland Winter Light Festival', usual: 'Early February', where: 'Around the city', about: 'Light art and performances on winter nights.', url: 'https://www.pdxwlf.com/', dates: { start: '2027-02-05', end: '2027-02-13' }, checked: '2026-12-23' },
  { photo: 'places/portland-rose-festival', name: 'Rose Festival opening day', usual: 'Late May', where: 'Portland', about: 'The city festival begins, with fireworks at night.', url: 'https://www.rosefestival.org/', dates: { start: '2027-05-28', end: '2027-05-28' }, checked: '2026-12-23' },
  { photo: 'places/portland-rose-festival', name: 'Rose Festival Junior Parade', usual: 'Early June', where: 'Portland', about: "The Rose Festival's parade for children.", url: 'https://www.rosefestival.org/', dates: { start: '2027-06-05', end: '2027-06-05' }, checked: '2026-12-23' },
  { photo: 'places/portland-rose-festival', name: 'Rose Festival Parade', usual: 'Mid June', where: 'Downtown', about: 'Floral floats and marching bands, then lit-up floats after dark.', url: 'https://www.rosefestival.org/events/2026/grandfloralstarlight', dates: { start: '2027-06-12', end: '2027-06-12', note: '7:30 to 10:30 p.m.' }, checked: '2026-12-23' },
  { photo: 'neighborhoods/Waterfront and Saturday Market', name: 'Portland Saturday Market season', usual: 'March to December 24', where: 'Waterfront Park and Ankeny Plaza', about: 'Craft stalls, food and music.', free: true, url: 'https://www.portlandsaturdaymarket.com/', dates: null, checked: '2026-12-23', note: 'Confirm the 2027 opening date. Sources disagree on whether it also opens on Sundays.' },
  { name: 'Last Thursday on Alberta', usual: 'Last Thursday of summer months', where: 'Northeast Alberta Street', about: 'Street art walk.', free: true, url: 'https://www.travelportland.com/neighborhoods/alberta-arts/', dates: null, checked: '2026-12-23', note: 'Confirm 2027 months.' },
  { name: 'Waterfront Blues Festival', usual: 'Early July', where: 'Waterfront Park', about: 'Ended.', url: 'https://waterfrontbluesfest.com/', dates: null, checked: '2026-12-23', note: 'Organizers announced in December 2026 that it will not return in 2027 or the foreseeable future. Do not list.' },
];
