# LibWestern

LibWestern shows students at Western University in London, Ontario, where they're likely to find a study seat, on a 3D map of campus. Nobody counts the seats, so the chance of finding one has to be estimated from what is known: whether the building is open, how full that kind of place usually is at that hour, the time of term and, at the three libraries with bookable study rooms, how booked those rooms are.

The site is at [www.libwestern.com](https://www.libwestern.com). It's a student project and isn't affiliated with Western University.

<p>
  <img src="docs/images/map-desktop.png" width="600" alt="The map in a desktop browser: Western's campus in 3D, with each study building labelled with its name and seat chance">
  <img src="docs/images/map-phone.png" width="173" alt="The map on a phone, with a sheet over it that lists study buildings by seat chance">
</p>

Each study building is labelled with its seat chance and coloured by it. Choosing one shows the chance on each floor, its study rooms with links to book them, the best time to go that day, what the estimate is based on, and other places with space and the walk to each. You can look at any time from yesterday to 30 days ahead. On a phone, a sheet over the map lists the buildings, best chance first, with a search. The All spots page at `/spots` has the same estimates in plain tables and works without JavaScript. [docs/map.md](docs/map.md) describes how the map behaves in more detail.

## How the estimate works

The catalogue in [`data/spots.ts`](data/spots.ts) has 44 library floors, lounges, atriums and lecture halls, and the 36 study rooms and tables that can be booked. Each of the 44 counts as one of six kinds of place, such as a large library or a lecture hall, and each kind has curves for how full it usually is at every half hour of a weekday, a Friday, a Saturday and a Sunday. Holidays use the Sunday curve. That occupancy is multiplied by a factor for the time of term, for example 1.5 in final exams and 0.5 in reading week, then adjusted a little for the floor, since entrance floors fill up before silent ones. In Weldon, Taylor and the Business Library, room bookings can push it up or down from there.

What matters to a student is the chance of finding a seat, so the last step asks: if you look at a few places, are all of them taken? A bigger floor gives you more places to look at, but nobody walks past every seat, so the number of places is the square root of the number of seats. The chance is `1 - taken^√seats`: a 300-seat floor that is 85% full comes out at 94%, and a 12-seat corner just as full at 43%. A lecture hall either has a class in it or doesn't, so its chance is the share of time it doesn't. Bookable rooms skip all of this, because LibCal, the libraries' booking system, says whether each one is free.

A closed building shows as closed, with its next opening time if that is known. The details give the reasons for an estimate, such as "Exam season" or "Usually quiet at this hour", and how far to trust it. Few floors have a published seat count of their own. The others were counted on a floor plan, split from a library's published total, or guessed, so most estimates are marked "Rough estimate". The curves and factors are in [`lib/estimate/config.ts`](lib/estimate/config.ts). They are reasoned guesses and haven't been fitted to data.

## How it's built

The app is Next.js 16, React 19 and TypeScript, and the map is three.js through React Three Fiber. The estimator, opening hours and recommendations are plain functions in `lib/` that take the time and the data they need as arguments. [`lib/service.ts`](lib/service.ts) joins them to the catalogue and to LibCal, for both the JSON API and the server-rendered `/spots` page.

### Room bookings are only a hint

For each of the three libraries, the server asks LibCal for the day's room slots and works out what share of those starting in the two hours after the time you're looking at are booked. Above half, that library's floors count as busier; below half, quieter. Booked rooms say something about how busy a library is, but they aren't its open tables, so they can move a floor's occupancy by at most 20 points, and the effect fades to nothing for times four hours or more ahead. LibCal doesn't document this endpoint, so every answer is checked against a schema, and if LibCal is down or changes its format, the site keeps working without live rooms.

Half is a stand-in for a normal level of bookings, which isn't known yet. `POST /api/collect` saves changes in the bookings to a Neon Postgres database, so that a real baseline for each time of day and term can be worked out later. Nothing uses that data yet. A GitHub Actions workflow is scheduled to call the endpoint every 10 minutes, but GitHub starts scheduled jobs late and skips many of them, so it runs far less often than that.

### The campus is a file in the repository

Roads, water, green space and about 3,600 buildings come from OpenStreetMap. `npm run campus:fetch` queries the Overpass API for a box around campus, converts the result to metres, estimates the heights OpenStreetMap leaves out, links each study building to its footprint, and writes [`public/campus.json`](public/campus.json) (1.1 MB, about 290 KB gzipped). Because that file is committed, the map needs no tile server, no API key and nothing from OpenStreetMap while it runs. Each study building also has a shape of its own, which is what lets it be picked out, coloured by seat chance and pulled apart into floors.

The downside is that a new building shows up only when someone runs the script again. The script won't replace the file with a suspiciously small result, and a test fails if a study building loses its footprint.

### The phone sheet has no drag code

On phones, the list of buildings and the details of the chosen one sit in a sheet that swipes between three heights. It is an ordinary scrolling element with CSS snap points, so momentum and screen readers work as they do on any page. The cost is a workaround for iOS, which won't scroll a container that lets touches through to what's behind it, even from a touch on the sheet itself ([WebKit bug 183870](https://bugs.webkit.org/show_bug.cgi?id=183870)). The sheet's handle is also a button, for anyone who can't swipe, and when the phone is turned sideways the sheet becomes a column beside the map.

## What it doesn't know

Every percentage is an estimate, and some of what goes into it is approximate. Hours for Western Libraries' branches come from their own feed, read far enough ahead to cover every day you can pick. A day the feed has no hours for shows as unknown. Every other building has a weekly schedule written by hand. All of these except the University Community Centre's are approximate, and their estimates say so. They close those buildings from December 23, 2026 to January 3, 2027, the university's winter break, because dates for individual buildings hadn't been published. They know about no other holidays, so on Good Friday they show their usual hours.

The term dates and holidays in [`data/calendar.ts`](data/calendar.ts) run from September 2026 to August 2027 and have to be updated each year. Midterm weeks are approximate. Walking times are straight-line distances with 30% added, so they can be off where there is no direct path.

## API

The map page uses the `GET` endpoints itself. All of them except `/api/rooms` take `at`, a time from the start of yesterday to 30 days ahead. It defaults to now, and without a time zone it is read as Toronto time. Invalid input gets a 400 with the reason.

| Request | Returns |
| --- | --- |
| `GET /api/spots` | Every spot's estimate, with free room counts at the three libraries and alternatives where seats are scarce |
| `GET /api/spots/weldon-4` | One spot, with a half-hourly forecast until closing time and the study rooms in its library. 404 if there is no such spot |
| `GET /api/rooms?lid=1349` | When each study room is free at Weldon (1349), Taylor (1348) or Business (1347). `date` can be today to 7 days ahead |
| `GET /api/recommend?from=weldon-main` | Places to go, ranked mainly by seat chance and walk. `from` is a spot id or `lat,lng`. Also takes `noise`, `group`, `outlets`, `food`, `noLibraries` and `limit`. With a spot id, `elsewhere=true` skips that spot's building and returns one place with space per building |
| `POST /api/collect` | Saves a snapshot of the bookings. Needs the `x-collect-secret` header |

## Running it

You need Node 22.13 or newer. The site runs without a database or any keys.

```bash
npm install
npm run dev          # http://localhost:3000
npm test
npm run lint
npm run typecheck
```

The tests run with the time zone set to UTC, so code that uses the machine's time zone instead of Toronto's gets caught. They don't use the network: the time and LibCal's answers are passed in or mocked, and the database code runs on PGlite, Postgres compiled to WebAssembly, with the real migrations. CI runs lint, type checking, the tests and a build on every push and pull request.

Three scripts regenerate committed files: `npm run sync:rooms` (the room list, from LibCal), `npm run campus:fetch` (the campus) and `npm run icons` (the icons and link preview image, drawn from [`components/brand/markPaths.ts`](components/brand/markPaths.ts)).

To collect booking data, set `DATABASE_URL` (a Neon connection string) and `COLLECT_SECRET` (any long random string) where the app runs, and run `npm run db:migrate` with `DATABASE_URL` set. The workflow in [`collect.yml`](.github/workflows/collect.yml) needs two repository secrets, `LIBWESTERN_URL` and the same `COLLECT_SECRET`, and does nothing without them. `LIBWESTERN_URL` has to be the address the site ends up at, because the job doesn't follow redirects. GitHub turns off scheduled workflows in public repositories after 60 days without activity.

## Map data

The campus data in `public/campus.json` is © OpenStreetMap contributors, available under the [Open Database License](https://www.openstreetmap.org/copyright).
