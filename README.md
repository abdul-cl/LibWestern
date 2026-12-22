# LibWestern

LibWestern estimates where Western University students can find a study seat right now. It covers libraries by floor, the 36 bookable LibCal study rooms (with live availability), affiliate-college libraries, lecture halls, and lesser-known "hidden gem" spots, and it recommends alternatives when a place is likely full.

It is a student portfolio project: the estimator, the live-room integration, the recommender, a JSON API, a snapshot collector, and a 3D campus map as the home page. The plain data table that used to live at `/` is now at `/check`.

> **Not affiliated with Western University.** LibWestern is an unofficial student project. It reads publicly available pages and feeds and is not endorsed by the university or its libraries.

## Architecture

```mermaid
flowchart LR
  Browser --> Map["Map home page + building popup"]
  Browser --> Check["/check data table"]
  Map -->|"static snapshot"| Campus["public/campus.json"]
  Map --> API["Next.js API routes"]
  Check --> API
  API --> Service["lib/service.ts"]
  Service --> Grid["LibCal availability grid"]
  Service --> Hours["LibCal hours feed"]
  Service --> Data["data/* catalogue, calendar, hours"]
  GHA["GitHub Actions (every 10 min)"] -->|"POST /api/collect"| API
  API --> Neon[("Neon Postgres")]
```

Pure modules (time, academic phase, opening hours, estimator, recommender, LibCal parsing) are unit-tested with no network. The service layer combines them with injected fetchers and an in-memory cache. If LibCal fails, the API still returns estimates, with `rooms.liveAvailable: false`.

## Data sources

| Source | Used for |
| --- | --- |
| LibCal availability grid: `POST https://calendar.lib.uwo.ca/spaces/availability/grid` (lids 1347 Business, 1348 Taylor, 1349 Weldon) | Live room bookings |
| LibCal hours feed: `https://calendar.lib.uwo.ca/api_hours_grid.php?format=json&weeks=2` | Library opening hours |
| Western Academic Calendar sessional dates (westerncalendar.uwo.ca), 2026-27 | Time-of-year phases (midterms, exams, reading week, ...) |
| Curated catalogue in `data/` (sources commented in each file) | Buildings, spots, seat counts, static hours for non-library buildings |

Requests to LibCal are cached (grid 180 s per room location and date, failures 60 s; hours 6 h) and identify the project in the `User-Agent`. API responses add an edge cache of `s-maxage=30, stale-while-revalidate=30`, so live room data stays only a few minutes old. Only `lib/libcal/` knows LibCal URLs and response shapes.

## How estimates work

Every spot gets a chance of finding a seat, a plain label, and a confidence. It is an estimate, not a measurement: nobody counts seats.

1. **Typical pattern.** Each spot has a profile (big library, quiet library, small library, student centre, faculty lounge, lecture hall) giving how full that kind of place usually is for each half hour, by weekday, Friday, Saturday and Sunday.
2. **Time of year.** That is multiplied by the academic phase, for example 1.5 in final exams, 1.25 in midterms, 0.5 in reading week, 0.35 in summer.
3. **Live nudge.** For Weldon, Taylor and Business, if more rooms are booked than usual the spot is nudged busier, and if fewer are booked, quieter. The nudge is at most 20 points and fades to zero over 4 hours from now, so it only affects the near term. Room data is fetched only for dates up to 7 days ahead.
4. **Seat chance.** Occupancy is turned into the chance of finding a seat, taking the number of seats into account (a 300-seat floor at 85% full still has seats; a 6-seat nook does not).
5. **Label and confidence.** The chance maps to a label such as "Lots of space" or "Filling up". Confidence is low where seat counts are estimated and higher where they are official or live data applies. A spot that is closed is always shown as closed: spots the catalogue marks closed (for example a renovation) show the reason and no reopening time, while spots closed by their building's hours show when they open next, when known.

Opening hours come from the LibCal feed for libraries and from hand-written schedules for other buildings. Some of those schedules are approximate (no published source). For them, confidence is lowered one step, the `why` list includes "Hours approximate", a closed result is shown with low confidence, and each spot in `/api/spots` carries `hoursConfidence: "low"`. `hoursConfidence` is also `"low"` when the hours for the requested date could not be determined (the estimate is then marked `unknown-hours`); otherwise it is `"high"`. The static schedules treat Dec 23, 2026 to Jan 3, 2027 as winter-break closure (Western's academic calendar; building-specific dates are not yet published), so non-library buildings show as closed then.

The constants are in `lib/estimate/config.ts` and the logic in `lib/estimate/estimate.ts`. All time maths uses `America/Toronto`, including opening hours past midnight and DST days.

## Recommendations and alternatives

`/api/recommend` ranks open spots by estimated chance (weighted by confidence), walking time from where you are, and your preferences: noise level, group size, outlets, food allowed, and excluding libraries. Spots under 15% and bookable rooms that are not free right now are left out. Hidden gems get a small bonus.

Spots in `/api/spots` can carry `alternatives`: up to 3 nearby spots in other buildings that currently have space ("Lots of space" or "Filling up"). Closed spots are never recommended, and if everything is closed the result is empty. See `lib/recommend.ts`.

## Snapshot pipeline

A GitHub Actions cron (`.github/workflows/collect.yml`) calls `POST /api/collect` every 10 minutes. The collector stores only booking slot status changes plus one summary row per building per run in Neon Postgres (Drizzle schema in `db/`). The data is kept so the estimator can be calibrated against reality later. The workflow does nothing, with a notice, until its secrets are set.

## Local setup

Requires Node 22.13 or newer.

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # Vitest, run with TZ=UTC
npm run lint
npm run typecheck
npm run sync:rooms   # regenerate data/rooms.generated.ts from LibCal
```

The site and API work without a database. Only `/api/collect` needs `DATABASE_URL`.

## Deployment (owner setup)

1. Create a Neon project.
2. Create a Vercel project from the GitHub repo.
3. In Vercel, set `DATABASE_URL` (the Neon connection string) and `COLLECT_SECRET` (a long random string).
4. Run `npm run db:migrate` with `DATABASE_URL` pointed at Neon.
5. Add `LIBWESTERN_URL` (the deployed site URL) and `COLLECT_SECRET` as GitHub repo secrets.

GitHub only runs scheduled workflows from the default branch, so collection starts once this is merged there.

Things to keep an eye on:

- Keep the GitHub repo public. The 10-minute schedule uses about 4,400 Actions minutes a month; private repos get 2,000 free.
- GitHub disables scheduled workflows in public repos after 60 days without repository activity. Collection then stops silently; push a commit or re-enable the workflow.
- Check Neon's free-tier compute allowance against a database that wakes every 10 minutes.

## API

`at` defaults to now and must be from yesterday to 30 days ahead. An `at` value without `Z` or an offset is read as Toronto wall time; timestamps in responses are UTC ISO-8601 instants. The GET endpoints return 400 for invalid input; `POST /api/collect` returns 401 for a bad or missing secret and 502 when every location failed.

| Endpoint | Purpose | Example |
| --- | --- | --- |
| `GET /api/spots?at=` | All spots with estimates, room counts and alternatives | `/api/spots?at=2026-12-17T14:00` |
| `GET /api/spots/[id]?at=` | One spot with a forecast and room statuses | `/api/spots/weldon-3` |
| `GET /api/rooms?lid=&date=` | Raw room availability for lid 1347, 1348 or 1349; date up to 7 days ahead | `/api/rooms?lid=1349&date=2026-12-17` |
| `GET /api/recommend?from=&noise=&group=&outlets=&food=&noLibraries=&limit=&at=` | Ranked recommendations; `from` is a spot id or `lat,lng` | `/api/recommend?from=weldon-main&noise=quiet&outlets=true&limit=5` |
| `POST /api/collect` | Snapshot collector; requires header `x-collect-secret` | `curl -X POST -H "x-collect-secret: $COLLECT_SECRET" $LIBWESTERN_URL/api/collect` |

## Campus map

The home page (`/`) is a 3D map of Western's campus in a warm dark theme. Buildings with study spots glow and carry a pill with their seat chance, coloured by how likely you are to find a seat. Buildings with several floors split into floor slabs coloured per floor while their popup is open.

On desktop, each study building's details open in a popup that appears from the building itself, with a small tail pointing at it. Phones get their own layout, with the details in a sheet under the map (see [Phones](#phones)).

- **Desktop:** resting the pointer on a study building (or its pill) for a moment opens a preview popup just above it. It stays open while the pointer is on the building or the popup and closes shortly after the pointer leaves both. On the way to the popup you can pass over other buildings: another building only takes over once the pointer rests on it (0.3 s). Click the building, or anywhere in the popup, to pin it: a pinned popup stays until you press its close button or Esc, or click empty map. Clicking another building switches to it.
- **Tablets and other touch screens with the desktop layout:** tap a study building or its pill: the map glides so the building sits in the lower part of the screen, and its popup opens above it. Tap another building to switch, or tap empty map or the close button to close. One finger pans the map and two fingers zoom it, also when the gesture starts on a pill; scrolling inside the popup never moves the map.
- **Popup contents:** the building's name, opening hours, seat chance and confidence, then dropdown sections: floors (open at first on desktop), study rooms (live LibCal availability with booking links), best time today, why we think this, a try-instead list, and spot info (noise, amenities, tips). The popup always stays fully on screen: it is sized to fit beside its building (and resized as you pan or zoom), flips below the building near the top of the map, slides along the edges, and if a pinned building moves off screen it waits at the edge without its tail. The colour key and the map attribution stay visible.
- **Edge pointers:** a study building that is out of view gets a small chip at the edge of the map, in its direction, with its status colour and name (buildings in nearly the same direction share one chip showing "+N"). On screens narrower than 480 px a chip leaves the name out, showing only its arrow and colour dot (and "+N" when shared), and at most four chips show, so phones stay uncluttered. Click or tap a chip to glide to the building and open its popup. Dragging or pinching from a chip still moves the map; chips stay clear of the top bar, the key and the reset button.
- **Time picker:** the top bar (on phones, its time chip) can show the map and popups for another time, from the start of yesterday to 30 days ahead (the picker enforces that range; room times only exist up to 7 days ahead). While a newly picked time loads, the map never shows the previous time's data.
- If the API is down or slow, the map still renders and every study building stays hoverable and tappable: each shows as a plain sand block with a pill reading its name and a dash. Its popup shows the building name and "Loading live data…", then "Live data unavailable" if the request fails. Buildings switch to their coloured and stacked look once data arrives. If WebGL is unavailable, the map area shows a card linking to `/check`, and the top bar and legend stay.

The campus geometry (buildings, roads, water, green space) is a committed snapshot in `public/campus.json`, pulled from OpenStreetMap. Regenerate it with:

```bash
npm run campus:fetch
```

Map data © OpenStreetMap contributors, available under the [Open Database License](https://www.openstreetmap.org/copyright). The map shows the attribution in its corner.

### Phones

Narrow windows (700 px wide or less) and short touch screens (a phone turned sideways) get a phone layout: the map on top and a sheet below it. Other screens keep the desktop layout described above.

- **The sheet** swipes between three stops: peek (just its header), half (where it starts) and full. Its handle is also a button, "Show more" or "Show less", that steps it from peek to half, half to full, and full back to half, for keyboards, switch access, and any phone where swiping fails. Below full, a swipe on the sheet moves the sheet; at full, the list or details scroll.
- **The list** ranks the study buildings by seat chance: open places first, then ones with no estimate, then closed ones. Each row shows the status colour, the name, the hours and the percent. Search matches building names and the spots inside them, ignoring case and accents, and focusing or tapping it raises the sheet to full, so results stay above the keyboard. A warning shows when live data is missing or out of date, and the footer holds the colour key and the data table link.
- **Details:** choosing a place (a row, a pill, the building, an edge pointer, or a "Try instead" suggestion) shows it in the sheet at half, and the map glides so the building sits in the middle of the map above the sheet. The details reuse the popup's sections, with floors open. All places, an empty-map tap, Esc, or the phone's Back button returns to the list: opening a place adds one history entry, so Back closes it instead of leaving the site.
- **Time chip:** the top bar shows "Now" or the picked time, like "Fri 3:00 PM". Tapping it opens quick picks (Now, In 1 hour, In 3 hours, and Tomorrow 10 AM, or This morning 10 AM before 6 AM) and a date and time field.
- **The map** keeps the same gestures, with compact pills: a status dot and the percent, and the chosen building's pill adds its name. Every pill and chip is still 44 px to tap. Reset view and the attribution ride just above the sheet; edge pointers stay in the map above them, so a building behind the sheet gets a chip there. All three hide at full. Phones render with at most a 1.5x pixel ratio and smaller shadows.
