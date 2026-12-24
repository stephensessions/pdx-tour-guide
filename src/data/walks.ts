import route from './routes/downtown-waterfront.json';
import type { LngLat } from '../lib/geo';
import type { Bounds } from '../lib/offline';

export interface Stop { name: string; at: LngLat; story: string[]; next?: string; sources: string[] }
export interface Walk {
  slug: string; title: string; summary: string; distance: string; time: string; ground: string;
  start: string; end: string; checked: string; walkedInPerson: boolean;
  bounds: Bounds; route: LngLat[]; stops: Stop[];
}

const pad = 0.008; // about half a mile of extra map around a downloaded walk
const line = route.geometry.coordinates as LngLat[];
const lons = line.map((p) => p[0]);
const lats = line.map((p) => p[1]);

export const walks: Walk[] = [
  {
    slug: 'downtown-waterfront',
    title: 'Downtown and the waterfront',
    summary: "From Portland's living room to the river, past a copper giant and a park two feet wide.",
    distance: '1.5 miles',
    time: 'About 1 hour with stops',
    ground: 'City sidewalks and a paved river path',
    start: 'Pioneer Courthouse Square, on the MAX light rail lines',
    end: 'Japanese American Historical Plaza, near Old Town/Chinatown MAX',
    checked: '2026-12-23',
    walkedInPerson: false,
    route: line,
    bounds: [Math.min(...lons) - pad, Math.min(...lats) - pad, Math.max(...lons) + pad, Math.max(...lats) + pad],
    stops: [
      {
        name: 'Pioneer Courthouse Square', at: [-122.67933, 45.51899],
        story: [
          'People call this brick plaza Portland\'s living room. A grand hotel stood here from 1890 to 1951, then a parking garage. The square opened in 1984, and about 50,000 named bricks helped pay for it.',
          'Find the tall column with the silver ball. That is the Weather Machine. At noon it shows one of three figures: a sun for a clear day, a blue heron for drizzle, or a dragon for a storm.',
        ],
        next: 'Walk south to 5th Avenue and Main Street. Look up at the building with the copper figure over its door.',
        sources: ['https://www.portland.gov/parks/pioneer-courthouse-square', 'https://en.wikipedia.org/wiki/Pioneer_Courthouse_Square'],
      },
      {
        name: 'Portlandia', at: [-122.67906, 45.51584],
        story: [
          'She kneels three stories up, holding a trident and reaching down to the street. In the United States, only the Statue of Liberty is a larger hammered copper statue.',
          'Sculptor Raymond Kaskey based her on the city seal. She arrived by river in October 1985 and was lifted into place here.',
        ],
        next: 'Head toward the river on Main and Salmon streets, then along Taylor Street to Naito Parkway.',
        sources: ['https://www.oregonhistoryproject.org/articles/historical-records/the-portland-building/', 'https://katu.com/news/local/portlandia-statue-arrives-in-the-rose-city-41-years-ago-this-week-portland-willamette-river-copper-building-landmark-oregon'],
      },
      {
        name: 'Mill Ends Park', at: [-122.67325, 45.51621],
        story: [
          'That small circle in the road is a real city park, two feet across. It began in the 1940s as an empty hole meant for a pole. Newspaper columnist Dick Fagan planted flowers in it and wrote about the leprechauns who lived there.',
          'It held the world record for smallest park for decades. A tiny park in Nagaizumi, Japan, now has the title.',
          'Traffic passes on both sides. Look from the crosswalk, and do not stop in the road.',
        ],
        next: 'Cross to the river side of Naito Parkway and turn right. The fountain is a block south.',
        sources: ['https://www.opb.org/article/2026/03/17/portland-mill-ends-park-50th-anniversary-second-smallest/', 'https://oregonencyclopedia.org/articles/mill_ends_park/', 'https://www.portland.gov/parks/mill-ends-park'],
      },
      {
        name: 'Salmon Street Springs', at: [-122.67309, 45.51532],
        story: [
          'This fountain was dedicated in 1988, but it had no name until a contest the next year. On hot days people run through the jets to cool off.',
          'The park around you was a highway, Harbor Drive, until 1974. It is often called the first major highway in the country to be taken out on purpose.',
        ],
        next: 'Follow the path by the river wall north, with the water on your right. It is just over half a mile to the next stop.',
        sources: ['https://www.portland.gov/parks/governor-tom-mccall-waterfront-park', 'https://www.cnu.org/what-we-do/build-great-places/harbor-drive-removal'],
      },
      {
        name: 'Skidmore Fountain', at: [-122.6709, 45.52243],
        story: [
          'When this fountain was dedicated in 1888, the plaza around it was the center of the city.',
          'Portland Saturday Market has filled this area with craft stalls and food since 1974. Its season runs from March to Christmas Eve.',
        ],
        next: 'Go back toward the river, then follow Naito Parkway north under the Burnside Bridge.',
        sources: ['https://www.portland.gov/parks/ankeny-plaza', 'https://traveloregon.com/things-to-do/oregon-attractions/shopping/portland-saturday-market/'],
      },
      {
        name: 'Japanese American Historical Plaza', at: [-122.67004, 45.52411],
        story: [
          'This part of the city was once Japantown. During World War II, the people who lived here were forced from their homes and sent to camps inland.',
          'The plaza was dedicated on August 3, 1990, in their memory. Read the words cut into the stones as you walk through. About 100 cherry trees bloom here in spring.',
        ],
        sources: ['https://www.portland.gov/parks/governor-tom-mccall-waterfront-park', 'https://planning.org/greatplaces/spaces/2012/tommccal.htm', 'https://www.travelportland.com/attractions/governor-tom-mccall-waterfront-park/'],
      },
    ],
  },
];
