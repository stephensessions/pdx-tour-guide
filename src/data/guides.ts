// Tips from the copywriter's batches are added at the end of the airport and tips pages.
import moreAirport from './copy/airport.json';
import moreTips from './copy/tips.json';
import { airportLive, transitLive, type Link } from './live-links';
export interface Section { heading: string; text: string[]; link?: Link; links?: Link[] }
export interface Guide { title: string; intro: string; sections: Section[]; sources: string[]; checked: string }

const airportFirst: Guide = {
  title: 'PDX Airport Guide',
  intro: 'One terminal, a train to downtown and shops that charge city prices.',
  checked: '2026-12-23',
  sections: [
    { heading: 'Take the train into the city', text: ['The MAX Red Line runs from the airport to downtown. Trains run often through most of the day.', 'The station is at the terminal, near baggage claim. Only the Red Line stops there, so any train will do. Tap a contactless card or phone on the green reader before you board.'], link: { label: 'Plan your trip at TriMet', url: 'https://trimet.org/planner' } },
    { heading: 'Find your gate', text: ['There is one main terminal. Concourses B and C are at the south end. D and E are at the north end.'], link: { label: 'Terminal map and flight status', url: 'https://www.flypdx.com/' } },
    { heading: 'Look up', text: ['The main terminal opened in August 2024 under a nine-acre roof of timber from Oregon and Washington.'] },
    { heading: 'Eat and shop without the airport markup', text: ['Shops and restaurants must charge the same as their stores in the city. Many are local, and Oregon has no sales tax.', 'With time to spare, look for the tiny Hollywood Theatre cinema, which shows short films made in the Northwest.'] },
    { heading: 'Get online', text: ['Wi-Fi is free. Join the network called flypdx.'] },
    { heading: 'See the carpet', text: ['Yes, people take photos of their feet on it. The teal PDX carpet became a local icon, and you will find it around the terminal.'] },
  ],
  sources: ['https://www.travelportland.com/meetings/pdx-airport/', 'https://www.portlandtourism.org/getting-around-portland-oregon/pdx-airport-to-downtown-portland-by-max/', 'https://www.bookinglane.com/airport-guide/portland-international-airport-pdx/', 'https://www.going.com/guides/portland-international-airport-pdx'],
};

const transitFirst: Guide = {
  title: 'Transit info',
  intro: 'You can see most of the city without a car. One fare covers trains, buses and the streetcar.',
  checked: '2026-12-23',
  sections: [
    { heading: 'Pay by tapping', text: ['Tap a contactless card or your phone on the green Hop reader every time you board. One fare lasts long enough to change between trains and buses.', 'Use the same card or phone all day. Once you reach the price of a day pass, the rest of the day is free.'], link: { label: 'Current fares at TriMet', url: 'https://trimet.org/fares/' } },
    { heading: 'MAX light rail', text: ['Four color-coded lines meet downtown: Red, Blue, Yellow and Orange. The Green Line now ends at Gateway, so change trains there. The Red Line goes to the airport. Red and Blue both stop at Washington Park, home of the zoo and the gardens.'], link: { label: 'MAX maps and times', url: 'https://trimet.org/max/' } },
    { heading: 'Portland Streetcar', text: ['Good for short hops: the Pearl District, Northwest 23rd, South Waterfront and the Central Eastside.'], link: { label: 'Streetcar map and arrivals', url: 'https://portlandstreetcar.org/' } },
    { heading: 'Washington Park shuttle', text: ['A free shuttle links the MAX station with the rose garden, the Japanese garden and other stops in the park.'], link: { label: 'Explore Washington Park', url: 'https://www.explorewashingtonpark.org/free-shuttle' } },
    { heading: 'Aerial tram', text: ['The tram up to Marquam Hill has its own ticket. It usually does not run on Sundays or holidays.'], link: { label: 'Tram hours and tickets', url: 'https://www.gobytram.com/' } },
    { heading: 'A stop older guides still list', text: ['The Skidmore Fountain MAX station has closed for good. For Saturday Market, use Old Town/Chinatown station.'] },
  ],
  sources: ['https://www.opb.org/article/2026/08/28/trimet-cuts-portland-riders-adjust-green-line/', 'https://trimet.org/fares/', 'https://www.travelportland.com/plan/max-light-rail/', 'https://www.portlandtourism.org/getting-around-portland-oregon/', 'https://travelportland.com/directory/japanese-gardens', 'https://en.wikipedia.org/wiki/Skidmore_Fountain_station'],
};

const tipsFirst: Guide = {
  title: 'Portland tips and tricks',
  intro: 'Small things that save time or money.',
  checked: '2026-12-23',
  sections: [
    { heading: 'The price on the tag is the price', text: ['Oregon has no sales tax.'] },
    { heading: 'Leave the car for Washington Park', text: ['Parking is limited and fills early on sunny weekends. Take MAX, then the free shuttle.'] },
    { heading: 'Plan around the odd closed day', text: ['The tram rests on Sundays. Some museums close on Mondays, and the Japanese garden has a weekly closed day. Check the official site the night before.'] },
    { heading: 'See the mansion view for free', text: ['The grounds and viewpoint at Pittock Mansion cost nothing. Tickets are for the house.'] },
    { heading: 'Going to Multnomah Falls in summer?', text: ['You may need a timed permit to park off I-84 during the day.'], link: { label: 'Forest Service details', url: 'https://www.fs.usda.gov/r06/columbiarivergorge/recreation/multnomah-falls' } },
    { heading: 'Saturday Market has a winter break', text: ['The season usually ends on Christmas Eve and starts again in March.'] },
    { heading: 'Read the street sign', text: ['Letters like SW or NE tell you which part of the city you are in. The same street number can exist in more than one, so include the letters in your maps app.'] },
  ],
  sources: ['https://www.bookinglane.com/airport-guide/portland-international-airport-pdx/', 'https://www.portland.gov/parks/portland-japanese-garden', 'https://www.portlandtourism.org/portland-oregon-itineraries/', 'https://www.portland.gov/parks/pittock-mansion', 'https://www.fs.usda.gov/r06/columbiarivergorge/recreation/multnomah-falls', 'https://traveloregon.com/things-to-do/oregon-attractions/shopping/portland-saturday-market/', 'https://www.travelportland.com/neighborhoods/northeast/'],
};
const add = (g: Guide, more: { heading: string; text: string[]; links?: Link[]; sources: string[] }[]): Guide =>
  ({ ...g, checked: '2026-12-24', sections: [...g.sections, ...more], sources: [...new Set([...g.sources, ...more.flatMap((m) => m.sources)])] });
const live = (links: Link[]) => ({ heading: 'Check before you go', text: ['Times and details change. These pages are kept up to date by the people who run them.'], links, sources: [] });
export const transit = add(transitFirst, [live(transitLive)]);
export const airport = add(airportFirst, [...moreAirport, live(airportLive)]);
export const tips = add(tipsFirst, moreTips);
