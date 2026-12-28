# Rules for this repo

- **Ease for guests comes first.** No sign-in screen or welcome tour. The only pop-up is "Add to your home screen", which Stephen asked for: once per phone or computer, on Home, easy to close. If ease and collecting emails conflict, ease wins.
- **Work on `draft`.** `main` is the live app and changes only when Stephen approves. After every push to `draft`, give Stephen the link: https://draft-pdx-tour-guide.stephensessions.workers.dev
- **This repo is public.** No keys, no private notes, no visitor data.
- **A missing source does not hold a page back** (Stephen, 2026-12-24). Keep `sources` and `checked` in the files for our own use, and don't show them. Never make up a fact, and keep every safety warning. Never invent quotes, legends, reviews or personal tips.
- **Prices show, with "Prices can change"** (Stephen, 2026-12-27). They come from the copy, and the page adds the note. Opening hours come from the copy too, and always say "usually". Link to the official page. Entries with no official link offer a web search. Timing stays general: "usually", "in summer". For anything live, link to whoever runs it, from `src/data/live-links.ts`.
- **Events show only with dates the organizer has confirmed for this year.** The "Every year" list gives only the usual time of year.
- A place inside Portland gets its part of town from its coordinates. A place outside needs a `region` from `src/data/areas.ts`.
- Mill Ends Park is no longer the world's smallest park, the Skidmore Fountain MAX station is closed, and the Waterfront Blues Festival has ended. Older sources get these wrong.
- **Lists have a picture beside each item** (Stephen, 2026-12-27). Walks and drives show the shape of their route. The rest show a free photo from Wikimedia Commons, Flickr or Unsplash, listed in `src/data/photos.json` with its author and license, and an icon where there's no good photo. The same photo shows large on the item's own page, with its credit. On Flickr, use only CC BY, CC BY-SA, CC0 and public domain. No Unsplash+. Look at every new photo before adding it, and never use one that shows a different place. Credits are on `/photo-credits/`.
- Do not show photos or drawings of the Portlandia statue. The sculptor kept the copyright.
- **Words come from the copy batches, not from hand edits.** Places, neighborhoods, areas, walks, drives, trips, tips and 40 trivia questions are loaded by `python3 scripts/import-copy.py <folder>`. Change the batch, then run it again. A story ends with a list (parking, what to bring, timing, address, price, phone), which the page shows as "Before you go". Never show a `[NEED: ...]` gap.
- **Stephen's copy rules:** never print two versions of a disputed fact. No "Skip it if" lines, and no negatives about a place unless the story is how it was fixed. Safety and access notes stay. No jokes on memorials, disasters or living cultures.
- **Top 99 Portland Restaurants:** always 99, never ranked or numbered. If one closes, replace it. The 100th is a surprise: keep it out of lists, filters and the map until the visitor finds it. Don't link to Eater, name it or credit it.
- **Scenic Drives count 5 minutes at each timed stop** (Stephen, 2026-12-27). Total time is driving plus that, and drive-past stops add nothing. Meals and longer visits are extra, and the page says so.
- **Neighborhood guides never shows a map** (Stephen, 2026-12-27). It is a list: Portland's neighborhoods first, then the regions, nearest first.
- Plain words, short sentences, no hype. No gradients, glows or blur. Keep color contrast at WCAG AA.
- Scripts and styles must stay in separate files. The security policy in `public/_headers` blocks inline scripts.
- Run `npm run build` and `npm test` before every push, and look at `tests/shots/`.
