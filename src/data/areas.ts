import type { LngLat } from '../lib/geo';
import type { Bounds } from '../lib/offline';

export interface Area {
  slug: string; name: string; full: string; kind: 'city' | 'region';
  label: LngLat; // where the button sits on the map
  anchor?: 'center' | 'left' | 'right' | 'top' | 'bottom';
  view: Bounds; // what the map shows after you pick it
  color: string; // the shape on the map
  pin?: string; // color of the circles for places here. Portland's show the city flag, set in global.css.
  text: string[]; trip?: string; sources: string[];
}
export const checked = '2026-12-23';
export const CITY: Bounds = [-122.86, 45.435, -122.47, 45.655];
export const REGION: Bounds = [-124.2, 43.75, -120.6, 46.3];

export const areas: Area[] = [
  { slug: 'north', name: 'North', full: 'North Portland', kind: 'city', label: [-122.725, 45.597], view: [-122.79, 45.53, -122.66, 45.625], color: '#6cb8e6',
    text: ['The wedge between two rivers, west of Williams Avenue. Come for Mississippi Avenue and the green St. Johns Bridge.'],
    sources: ['https://www.portland.gov/code/17/92/020', 'https://www.travelportland.com/?p=65738'] },
  { slug: 'northeast', name: 'Northeast', full: 'Northeast Portland', kind: 'city', label: [-122.575, 45.557], view: [-122.67, 45.522, -122.55, 45.585], color: '#f6c431',
    text: ['North of Burnside Street and east of Williams Avenue. It has old movie houses, the murals of Alberta Street and the streets of big historic homes in Irvington. The airport is here too.'],
    sources: ['https://www.portland.gov/code/17/92/020', 'https://www.travelportland.com/neighborhoods/northeast/', 'https://www.portland.gov/neighborhoods/irvington'] },
  { slug: 'southeast', name: 'Southeast', full: 'Southeast Portland', kind: 'city', label: [-122.57, 45.49], view: [-122.672, 45.49, -122.6, 45.524], color: '#e8637f',
    text: ['South of Burnside Street and east of the river. Hawthorne Boulevard runs through it with block after block of vintage shops and cafes, and the science museum sits on the riverbank.'],
    sources: ['https://www.travelportland.com/?p=11742', 'https://omsi.edu/'] },
  { slug: 'south', name: 'South', full: 'South Portland', kind: 'city', label: [-122.665, 45.443], anchor: 'left', view: [-122.69, 45.484, -122.66, 45.513], color: '#7d4fb0',
    text: ["The newest part of the city. Until May 2020 these streets were in Southwest and had addresses that began with a zero. It is a thin strip between Naito Parkway and the river, with the aerial tram at its heart."],
    sources: ['https://www.portland.gov/transportation/pbot-projects/construction/south-portland-addressing-project', 'https://content.govdelivery.com/accounts/ORPORTLAND/bulletins/289116c'] },
  { slug: 'southwest', name: 'Southwest', full: 'Southwest Portland', kind: 'city', label: [-122.727, 45.49], view: [-122.725, 45.503, -122.667, 45.525], color: '#79b85a',
    text: ['Downtown, the waterfront and the hills behind them. Most first visits start here. The gardens and zoo of Washington Park are here too.'],
    sources: ['https://www.portland.gov/parks/pioneer-courthouse-square', 'https://www.portland.gov/so/node/3827'] },
  { slug: 'northwest', name: 'Northwest', full: 'Northwest Portland', kind: 'city', label: [-122.785, 45.56], view: [-122.745, 45.519, -122.667, 45.552], color: '#ee8a35',
    text: ['North of Burnside Street and west of the river. It runs from Old Town Chinatown and the brick warehouses of the Pearl District up to the trees of Forest Park.'],
    sources: ['https://www.travelportland.com/neighborhoods/northwest/'] },
  { slug: 'vancouver', name: 'Vancouver, WA', full: 'Vancouver, Washington', kind: 'region', pin: '#6d3fc0', color: '#9a7be0', label: [-122.74, 45.86], view: [-122.71, 45.605, -122.61, 45.65],
    text: ['Just across the Columbia River, in another state. It grew up around a British fur trading fort, and took its name well before the Canadian city did.', 'The waterfront has a park and a pier that reaches out over the river.'],
    trip: 'About 15 minutes from Portland by car when traffic is light.',
    sources: ['https://explorewashingtonstate.com/vancouver/', 'https://www.nps.gov/fova/learn/historyculture/hbcfort1.htm'] },
  { slug: 'gorge', name: 'The Gorge', full: 'Columbia River Gorge', kind: 'region', pin: '#c2510c', color: '#f0893a', label: [-121.48, 45.72], view: [-122.3, 45.5, -122.05, 45.64],
    text: ['The Columbia River cuts through the mountains here between high cliffs, and waterfalls drop to the old highway below. Eight of them line the stretch east of Crown Point, Multnomah Falls included.'],
    trip: 'Crown Point is about 25 miles from downtown Portland.',
    sources: ['https://www.nps.gov/places/crown-point-national-natural-landmark.htm', 'https://www.travelportland.com/region/crown-point-vista-house/'] },
  { slug: 'mt-hood', name: 'Mt. Hood', full: 'Mt. Hood', kind: 'region', pin: '#4a5568', color: '#8b9bb5', label: [-121.72, 45.3], view: [-121.85, 45.27, -121.6, 45.42],
    text: ['A volcano, and the highest point in Oregon at about 11,240 feet. You can see it from Portland on a clear day.', 'Snow and ice can close roads or call for tire chains. Check conditions before you drive up.'],
    trip: 'Timberline Lodge is about 60 miles from Portland.',
    sources: ['https://oregonencyclopedia.org/articles/mt_hood', 'https://en.wikipedia.org/wiki/Timberline_Lodge'] },
  { slug: 'astoria', name: 'Astoria', full: 'Astoria', kind: 'region', pin: '#c62828', color: '#e4575a', label: [-123.72, 46.15], view: [-123.9, 46.15, -123.76, 46.21],
    text: ['A hillside port near the mouth of the Columbia River. American fur traders set up a post here in 1811, which makes it the oldest city in Oregon.', 'Native people, among them the Clatsop and Chinook, lived along the lower river long before that.'],
    trip: 'About 96 miles from Portland, or roughly two hours by car.',
    sources: ['https://en.wikipedia.org/wiki/Astoria,_Oregon', 'https://www.homeexchange.com/blog/news-astoria-oregon-100-years-of-its-iconic-column-and-a-port-town-worth-more-than-a-portland-day-trip/'] },
  { slug: 'coast', name: 'The Coast', full: 'Oregon Coast', kind: 'region', pin: '#00798c', color: '#35b3c2', label: [-124.14, 44.15], anchor: 'left', view: [-124.03, 45.85, -123.9, 45.93],
    text: ['Wide sand, dark sea rocks and forested headlands. Every beach in Oregon is open to the public, free.', 'The water is cold and the waves can surprise you. Keep an eye on the tide and on children.'],
    trip: 'Cannon Beach is about 80 miles from Portland. Allow one and a half to two hours by car.',
    sources: ['https://assets.simpleviewinc.com/simpleview/image/upload/v1/clients/cannonbeachor/CBGeneralInfo_fb0d8063-a29c-4d72-b42a-3409d50687aa.pdf', 'https://www.cannonbeach.org/things-to-do/beaches-and-parks/beaches/'] },
  { slug: 'wine-country', name: 'Wine country', full: 'Wine country', kind: 'region', pin: '#a3195b', color: '#cf5596', label: [-123.2, 45.08], view: [-123.25, 45.18, -122.93, 45.33],
    text: ['Hills of vines around the towns of Newberg, Dundee and McMinnville. David Lett planted the first Pinot noir in the Willamette Valley in 1965, and the grape made the area famous.', 'If you plan to taste, book a tour or choose a driver first.'],
    trip: 'The Dundee Hills are about 30 miles southwest of Portland.',
    sources: ['https://visitmcminnville.com/?p=95751', 'https://mwg.aaa.com/via/eat-drink/pinot-noir-willamette-valley'] },
  { slug: 'willamette-valley', name: 'Willamette Valley', full: 'Willamette Valley', kind: 'region', pin: '#8a6500', color: '#e3bd35', label: [-122.52, 44.68], view: [-123.1, 44.82, -122.6, 45.02],
    text: ['The wide farm valley south of Portland, with Salem, the state capital, in the middle. Its largest state park has a trail that passes ten waterfalls.'],
    trip: 'Silver Falls State Park is about 20 miles beyond Salem.',
    sources: ['https://www.wikipedia.org/wiki/South_Falls', 'https://stateparks.oregon.gov/park_211.php'] },
  { slug: 'central-oregon', name: 'Central Oregon', full: 'Central Oregon', kind: 'region', pin: '#7a4a21', color: '#b07a4a', label: [-121.2, 44.3], view: [-121.65, 43.9, -120.98, 44.43],
    text: ['The dry side of the mountains. Rain clouds empty over the Cascades, so the land beyond them is high desert, with juniper, sagebrush and old lava. Bend is the largest city, and Redmond and Sisters are close by.', 'In winter, check the mountain roads before you set out.'],
    trip: 'Bend is about 160 miles from Portland, or roughly three hours by car.',
    sources: ['https://visitcentraloregon.com/wp-content/uploads/2022/03/1_VCO-FactSheet_2022.pdf', 'https://traveloregon.com/things-to-do/getting-around-oregon/', 'https://mwg.aaa.com/via/places-visit/oregon-high-desert'] },
];
