# LibWestern

LibWestern shows students at Western University in London, Ontario, where they're likely to find a study seat, on a 3D map of campus. Nobody counts the seats, so the chance of finding one has to be estimated from what is known: whether the building is open, how full that kind of place usually is at that hour, the time of term and, at the three libraries with bookable study rooms, how booked those rooms are.

The site is at [www.libwestern.com](https://www.libwestern.com). It's a student project and isn't affiliated with Western University.

<p>
  <img src="docs/images/map-desktop.png" width="600" alt="The map in a desktop browser: Western's campus in 3D, with each study building labelled with its name and seat chance. Weldon is open: its floors are apart, coloured by seat chance, beside a popup that lists them">
  <img src="docs/images/map-phone.png" width="173" alt="The map on a phone, with a sheet over it that lists study buildings by seat chance">
</p>

Each study building is labelled with its seat chance and coloured by it. Choosing one shows the chance on each floor, its study rooms with links to book them, the best time to go that day, what the estimate is based on, and other places with space and the walk to each. You can look at any time from yesterday to 30 days ahead.

<img src="docs/images/floor-desktop.png" width="600" alt="Weldon's main floor, lifted off the map: its walls and furniture, with colours from red to green for the chance of a free seat, beside a list of where to look first">

Each floor opens as a plan with a heat map: the chance of a free seat within a few steps of each spot, with the study rooms coloured by whether they are free to book.

Some rooms are kept for one program, such as Computer Science's lab and lounge in Middlesex College. They show a lock and who they are for, and don't count toward a building's chance until you say what you study. That choice stays in a cookie in your browser. On a phone, a sheet over the map lists the buildings, best chance first, with a search. The All spots page at `/spots` has the same estimates in plain tables and works without JavaScript. [docs/map.md](docs/map.md) describes how the map behaves in more detail.

## How the estimate works

The catalogue in [`data/spots.ts`](data/spots.ts) has 81 library floors, lounges, atriums, cafés and lecture halls in 29 buildings, and the 36 study rooms and tables that can be booked. For each of the 81, the estimate answers two questions.

**How full is it usually at such a time?** Nobody publishes that for Western, so it comes from places where people were counted: years of head counts and sensor readings from university libraries in Germany, the US and Ontario, and studies of student centres and lounges. They give curves for how full each kind of place is at every half hour of a weekday, a Friday, a Saturday and a Sunday, and how that changes over a term. Libraries are at their fullest around three in the afternoon, a food court at noon. A library starts a term with quiet evenings, and has its busiest days in the last week of classes. How full Western's own places get is set by the library most like Weldon, Stauffer at Queen's in Kingston, by Western's room calendar, and by what students and staff write about each building. Full goes by places rather than chairs, because a table for four with two people at it is taken for most of us. In Weldon, Taylor and the Business Library, room bookings can push the estimate up or down a little.

**What are the odds of a seat then?** Not whether a chair is free somewhere, as one nearly always is, but whether you find a seat without hunting for it. That gets hard once about 90% of the places are taken. The same hour differs a lot from one day to the next, so a place that is usually 86% full has a seat for you about every other time. The curve is checked against 39,000 head counts in Karlsruhe's libraries. Averaged over rooms and hours that are equally full, the two agree to within 8 points, though a single room can be off by more. In a study in Ankara, half of the students wouldn't sit down at a table with a stranger, so where most seats are at shared tables the chance is lower.

| Usually full | Chance at single desks | Chance at shared tables |
| --- | --- | --- |
| 50% | 95% | 75% |
| 70% | 80% | 55% |
| 80% | 65% | 40% |
| 90% | 40% | 20% |
| 95% | 15% | 10% |

A guess is never certain, so it stays between 5% and 95% and is rounded to the nearest 5%.

Some places skip all of this. A lecture hall goes by what it is booked for in Western's public room calendar, and SEI's Grand Hall and three atriums are closed while the calendar has an event in them. Bookable rooms go by LibCal, the libraries' booking system, which says whether each one is free.

### Where on a floor

The heat map uses the same rule on the seats around you instead of the whole floor, with closer ones counting for more. So some parts of a floor are better than the floor's own number and some are worse. First the floor's estimate has to be spread over its parts, because people don't fill a floor evenly. A desk with dividers goes before a bench in a hallway, a seat at a window before one in the middle, and one with an outlet before one without. How much sooner was set by hand to match the differences that libraries found when they counted people, and Weldon's Main floor and Mezzanine mostly follow Western Libraries' own count from 2022. The sources are listed in [`lib/floors/crowd.ts`](lib/floors/crowd.ts).

This is a hint about where to look first. The best published model, which knew 24 facts about each desk in one library, was right about whether a desk was taken 72% of the time, and this one knows far less.

### How far to trust it

A closed building shows as closed, with its next opening time if that is known. The details say how full the place usually is at that hour, what else counts, such as "Exam season", and how far to trust it.

The only public count of seats at Western we found is of Weldon, in the April 2022 exams, when the pandemic still kept people away. It found Weldon emptier than this estimate says it is in exams. How full each place gets is a judgment from what is known about it, so a place can be off by 15 points or more, and most are marked "Rough estimate". The numbers and where each one comes from are in [`lib/estimate/config.ts`](lib/estimate/config.ts) and [`lib/estimate/chance.ts`](lib/estimate/chance.ts). A [test](tests/data/reality.test.ts) holds them to what people at Western know, such as that the UCC is packed at lunch and that Music has room.

## How it's built

The app is Next.js 16, React 19 and TypeScript, and the map is three.js through React Three Fiber. The estimator, opening hours and recommendations are plain functions in `lib/` that take the time and the data they need as arguments. [`lib/service.ts`](lib/service.ts) joins them to the catalogue and to LibCal, for both the JSON API and the server-rendered `/spots` page.

### Room bookings are only a hint

For each of the three libraries, the server asks LibCal for the day's room slots and works out what share of those starting in the two hours after the time you're looking at are booked. More than is normal for the hour, and that library's floors count as busier; less, and they count as quieter. Booked rooms say something about how busy a library is, but they aren't its open tables, so they can move an even chance by at most 15 points or so, and the effect fades to nothing for times four hours or more ahead. LibCal doesn't document this endpoint, so every answer is checked against a schema, and if LibCal is down or changes its format, the site keeps working without live rooms.

What is normal isn't known yet. Until it is, rooms are taken to be nearly as full as the library around them. `POST /api/collect` saves changes in the bookings to a Neon Postgres database, so that a real baseline for each time of day and term can be worked out later. Nothing uses that data yet. A GitHub Actions workflow is scheduled to call the endpoint every 10 minutes, but GitHub starts scheduled jobs late and skips many of them, so it runs far less often than that.

### The campus is a file in the repository

Roads, water, green space and about 3,600 buildings come from OpenStreetMap. `npm run campus:fetch` queries the Overpass API for a box around campus, converts the result to metres, adds the buildings' heights, links each study building to its footprint, and writes [`public/campus.json`](public/campus.json) (1.1 MB, about 300 KB gzipped). Because that file is committed, the map needs no tile server, no API key and nothing from OpenStreetMap while it runs. Each study building also has a shape of its own, which is what lets it be picked out, coloured by seat chance and pulled apart into floors.

The heights are measured. OpenStreetMap has the number of storeys of only 42 of those buildings, so on January 2, 2027, they were worked out from Ontario's public elevation data: a laser survey flown in 2017 and, for what was built after it, a model made from air photos taken in spring 2020. Three are newer than both: SEI's height comes from its shadow in an air photo of 2025, and those of two residences, Burnlea Hall and University Drive, from their storeys. On the map a building is one flat block, about as high as its main roof. Towers, such as Middlesex's, are left out. The numbers are in [`data/heights.json`](data/heights.json). Nine buildings without one keep an estimate.

The downside is that a new building shows up only when someone runs the script again. The script won't replace the file with a suspiciously small result, and a test fails if a study building loses its footprint.

### Floor plans are data

Every floor in [`data/floors`](data/floors) is a list of walls, rooms and pieces of furniture in metres, placed on the building's outline from the map. The 3D floor, the heat map, the seat counts and the text beside the plan all come from that one list. A test checks each plan against the campus and the catalogue: the floor has to lie inside its building, have about as many seats as the catalogue says, and include every room that can be booked. A building's plans load when somebody opens it.

They were drawn by hand from public sources: the libraries' maps, architects' and contractors' pages, photos and Western's virtual tour. Each plan lists its sources and says how good they are.

### The phone sheet has no drag code

On phones, the list of buildings and the details of the chosen one sit in a sheet that swipes between three heights. It is an ordinary scrolling element with CSS snap points, so momentum and screen readers work as they do on any page. The cost is a workaround for iOS, which won't scroll a container that lets touches through to what's behind it, even from a touch on the sheet itself ([WebKit bug 183870](https://bugs.webkit.org/show_bug.cgi?id=183870)). The sheet's handle is also a button, for anyone who can't swipe, and when the phone is turned sideways the sheet becomes a column beside the map.

## What it doesn't know

Every percentage is an estimate, and some of what goes into it is approximate. Hours for Western Libraries' branches come from their own feed, read far enough ahead to cover every day you can pick. A day the feed has no hours for shows as unknown. Every other building has a weekly schedule written by hand. Those of Ivey, the Social Science Centre, SEI, the Rec Centre, The Spoke, and King's and Huron's libraries are published. The rest are approximate, and their estimates say so: the students' council, for one, gives two answers for the University Community Centre. The schedules close all of these buildings on statutory holidays and from December 23, 2026 to January 3, 2027, the university's winter break, because dates for individual buildings hadn't been published.

The floor plans are drawn for this site from what is public. Of the 65 floors, 5 follow a plan or photos that show the furniture and 26 a plan of the walls and rooms. The other 34 are sketches from photos and descriptions, so where things stand on them is a guess. Western's own floor plans need a login and weren't used. Each floor says which kind it is and what it was drawn from.

What the lecture halls, SEI's Grand Hall and three atriums are booked for was copied from Western's room calendar on January 2, 2027, for the winter term only ([`data/bookings.ts`](data/bookings.ts)). Anything booked since isn't in it, and for other terms a hall goes by how often Western's big halls are in use at that hour. Whether an empty hall is unlocked isn't known, nor are events in other places.

Rooms that a department books itself, such as Social Science's, have a link to their booking page but no live times. Nobody publishes a full list of the rooms kept for one program, so some may be missing.

The term dates and holidays in [`data/calendar.ts`](data/calendar.ts) run from September 2026 to August 2027 and have to be updated each year. Midterm weeks are approximate, and so is the day exams begin to thin out. Walking times are straight-line distances with 30% added, so they can be off where there is no direct path.

## API

The map page uses the `GET` endpoints itself. All of them except `/api/rooms` take `at`, a time from the start of yesterday to 30 days ahead. It defaults to now, and without a time zone it is read as Toronto time. In `/api/spots`, a place that is kept for some students says for whom under `access`. `/api/recommend` leaves those places out, unless `for` says what someone studies, such as `computer-science` or `law,graduate`. Invalid input gets a 400 with the reason.

| Request | Returns |
| --- | --- |
| `GET /api/spots` | Every spot's estimate, with free room counts at the three libraries and alternatives where seats are scarce |
| `GET /api/spots/weldon-4` | One spot, with a half-hourly forecast until closing time and the study rooms in its library. 404 if there is no such spot |
| `GET /api/rooms?lid=1349` | When each study room is free at Weldon (1349), Taylor (1348) or Business (1347). `date` can be today to 14 days ahead |
| `GET /api/recommend?from=weldon-main` | Places to go, ranked mainly by seat chance and walk. `from` is a spot id or `lat,lng`. Also takes `noise`, `group`, `outlets`, `food`, `noLibraries`, `for` and `limit`. With a spot id, `elsewhere=true` skips that spot's building and returns one place with space per building |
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

The campus data in `public/campus.json` is © OpenStreetMap contributors, available under the [Open Database License](https://www.openstreetmap.org/copyright). The heights in it and in `data/heights.json` come from the Ontario Digital Terrain and Surface Models. Contains information licensed under the [Open Government Licence – Ontario](https://www.ontario.ca/page/open-government-licence-ontario).
