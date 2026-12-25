# pdx-tour-guide

A free, mobile-first web app for people visiting Portland, Oregon: self-guided walks, a map, places to see, neighborhoods, airport and transit help, tips, events and trivia. The name is tentative.

**Status:** in development, not launched. Hidden from search engines.

## Run it

Needs Node 22.12 or newer.

| Command | What it does |
|---|---|
| `npm install` | Installs everything |
| `npm run dev` | Runs the app while you edit (offline mode is off here) |
| `npm run build` | Checks the code and content, then builds into `dist/` |
| `npm run preview` | Serves `dist/` the way Cloudflare will |
| `npm test` | Tests the built app on phone-sized screens. Needs Google Chrome (set `CHROME` to its path) |

## Where things are

| Path | Holds |
|---|---|
| `src/content/places/*.md` | One file for each don't-miss place, made by `scripts/import-copy.py` |
| `src/data/copy/*.json` | Neighborhoods, areas, walks, trips, trivia and tips, made by the same script |
| `src/data/walks.ts`, `src/data/routes/` | Walks, their stops and route lines |
| `src/data/areas.ts` | The six parts of Portland and the areas beyond it |
| `src/data/region-shapes.json` | Colored shapes for the zoomed-out map, made by `scripts/region-shapes.py` |
| `src/data/portland-parts.json` | The city's own boundaries for the six parts |
| `src/data/landmark-lines.json` | The two rivers and three freeways, for zoomed-out maps |
| `src/data/neighborhoods.ts`, `guides.ts`, `trivia.ts` | Neighborhoods; airport, transit and tips; questions |
| `src/data/events.ts` | The perennial events calendar |
| `src/lib/offline.ts` | Downloading walks and reading saved maps |
| `src/lib/map.ts` | Map colors and labels |
| `src/lib/add-to-phone.ts` | The "Add to your home screen" pop-up on Home |
| `src/lib/area-map.ts` | The map that opens Portland map, Neighborhood guides and Don't-miss places |
| `scripts/` | Builds the service worker, which makes the app open without a signal |

## Updating events

Every event in `events.ts` stays in the list from year to year. Set `dates` only after the organizer confirms this year's dates on its own site, and update `checked`. An event with `dates: null` is a reminder for us and never shows in the app.

## Before launch

- [ ] Test on a real iPhone and a real Android phone, including airplane mode
- [ ] Walk all twelve routes and correct them
- [ ] Find sources for the 185 entries held back, and official links for 180 more
- [ ] Photos, through Image-Dropper
- [ ] Accounts, favorites and the email list. Downloads are open to everyone until then
- [ ] Automatic event sources
- [ ] Donation link
- [ ] Remove `noindex` in `public/_headers`, `public/robots.txt` and `src/layouts/Base.astro`

## Credits

City boundaries: City of Portland open data. Map data © OpenStreetMap contributors. Tiles by OpenFreeMap and OpenMapTiles. Typeface: Figtree.
