# Rules for this repo

- **Ease for guests comes first.** No sign-in screen or welcome tour. The only pop-up is "Add to your home screen", which Stephen asked for: once per phone or computer, on Home, easy to close. If ease and collecting emails conflict, ease wins.
- **Work on `draft`.** `main` is the live app and changes only when Stephen approves.
- **This repo is public.** No keys, no private notes, no visitor data.
- **Every fact needs a source and a check date.** The build fails on a place without them. Never invent quotes, legends, reviews or personal tips.
- **No exact prices or opening hours.** Link to the official page.
- **Events show only with dates the organizer has confirmed for this year.**
- A place inside Portland gets its part of town from its coordinates. A place outside needs a `region` from `src/data/areas.ts`.
- Mill Ends Park is no longer the world's smallest park, the Skidmore Fountain MAX station is closed, and the Waterfront Blues Festival has ended. Older sources get these wrong.
- Do not show photos or drawings of the Portlandia statue. The sculptor kept the copyright.
- Plain words, short sentences, no hype. No gradients, glows or blur. Keep color contrast at WCAG AA.
- Scripts and styles must stay in separate files. The security policy in `public/_headers` blocks inline scripts.
- Run `npm run build` and `npm test` before every push, and look at `tests/shots/`.
