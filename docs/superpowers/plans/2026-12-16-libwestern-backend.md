# LibWestern Backend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the data, estimation, live-room, recommendation, and snapshot-collection backend of LibWestern, plus a JSON API and a plain table page to check its output.

**Architecture:** One Next.js App Router project in TypeScript. Pure modules (time, phase, hours, estimator, recommender, LibCal parsing) are unit-tested with no network. A service layer combines them with injected fetchers and an in-memory cache. API routes and the check page call the service. A GitHub Actions cron calls a protected `/api/collect` route that writes booking changes and per-building summaries to Neon Postgres through Drizzle.

**Tech Stack:** Next.js (latest, App Router), TypeScript strict, Zod, Vitest, Drizzle ORM + `@neondatabase/serverless` (prod) + `@electric-sql/pglite` (tests), GitHub Actions, Vercel.

**Spec:** `docs/superpowers/specs/2026-12-16-libwestern-design.md` (read it alongside this plan).

## Global Constraints

- Every time calculation uses `America/Toronto`, never the server's local zone. Tests run with `TZ=UTC` to catch leaks.
- TypeScript `strict: true`. No `any` in `lib/`.
- Free tiers only: Vercel hobby, Neon free, GitHub Actions.
- LibCal politeness: grid responses are cached **180 s** per `lid + date` (failures cached 60 s). Hours responses are cached 6 h. Every request sends `User-Agent: LibWestern/0.1 (+https://github.com/abdul-cl/LibWestern)` and `Referer: https://calendar.lib.uwo.ca/allspaces`.
- Only `lib/libcal/` knows LibCal URLs and response shapes.
- Fail soft: if LibCal fails, the API still returns estimates (`rooms.liveAvailable: false`, `estimate.status: 'unknown-hours'` where hours are missing). Never a 500.
- Every estimate carries a `%`, a plain label, and a `confidence`. `closed` on a spot overrides everything.
- `at` query param: defaults to now, is clamped to **[now − 1 day, now + 30 days]**, and returns 400 outside that.
- The live nudge is at most **±20 points** and fades linearly to zero over **4 hours** after now. Room data is fetched only for dates ≤ **7 days** ahead.
- The collector runs **every 10 minutes** (GitHub Actions) and stores **only slot status changes plus one summary row per building per run**.
- Before writing code against Next.js, Drizzle, Zod, or pglite APIs, look up current docs (Context7). Versions move.

## Review Focus

1. **Hours past midnight.** Weldon is open 8am–1am. At 00:30 on Tuesday it must count as open (Monday's interval), with `closesAt` 01:00. LibCal's `"12am"` as a closing time means midnight at the end of that day. (Test in Task 3.)
2. **DST days.** On 2026-11-01 (fall back) and 2027-03-14 (spring forward), half-hour indexes, `fromTorontoLocal`, and open state must stay correct. (Tests in Task 1 and Task 3.)
3. **Server in UTC.** Vercel runs in UTC. Every module must give the same answers under `TZ=UTC` (enforced by the Vitest setup in Task 1).
4. **LibCal down, changed, or empty.** A non-200 response, an HTML response, a missing `slots` key, or `slots: []` on a holiday must give `liveAvailable: false` (or 0 free rooms when it's legitimately empty) and the rest of the response intact. (Test in Task 8.)
5. **Everything closed (3am, holiday closure).** `/api/spots` returns all-Closed estimates with `opensAt`, and `recommend` returns `[]`. Alternatives never include closed spots or the spot itself. (Tests in Tasks 7 and 8.)

---

## File Structure

```
app/
  page.tsx                     check table (Task 10)
  api/spots/route.ts           GET list (Task 8)
  api/spots/[id]/route.ts      GET detail (Task 8)
  api/rooms/route.ts           GET raw rooms (Task 8)
  api/recommend/route.ts       GET recommendations (Task 8)
  api/collect/route.ts         POST collector (Task 9)
lib/
  types.ts                     shared domain types (Task 1, extended later)
  time.ts                      Toronto time helpers (Task 1)
  phase.ts                     academic phase lookup (Task 2)
  hours.ts                     open-state resolution, LibCal-agnostic (Task 3)
  cache.ts                     in-memory TTL cache with in-flight dedupe (Task 6)
  libcal/hours.ts              fetch + parse LibCal hours feed (Task 3)
  libcal/grid.ts               fetch + parse availability grid, room summaries (Task 6)
  estimate/config.ts           profiles, multipliers, thresholds (Task 5)
  estimate/estimate.ts         estimator + forecast (Task 5)
  recommend.ts                 ranking + alternatives (Task 7)
  service.ts                   composes everything (Task 8)
  api/params.ts                query parsing / validation (Task 8)
  collect/diff.ts              slot change detection (Task 9)
  collect/collect.ts           collector orchestration (Task 9)
db/
  schema.ts, store.ts          Drizzle schema + SnapshotStore impl (Task 9)
data/
  calendar.ts                  academic phases + holidays (Task 2)
  hours.ts                     static schedules for non-library buildings (Task 3)
  buildings.ts                 buildings (Task 4)
  rooms.generated.ts           LibCal rooms, generated (Task 4)
  spots.ts                     spot catalogue (Task 4)
scripts/sync-rooms.ts          regenerates rooms.generated.ts (Task 4)
tests/…                        mirrors lib/ and data/; fixtures in tests/fixtures/
.github/workflows/ci.yml, collect.yml
```

---

### Task 1: Scaffold, CI, and Toronto time helpers

**Files:**
- Create: Next.js scaffold, `vitest.config.ts`, `tests/setup.ts`, `.github/workflows/ci.yml`, `lib/types.ts`, `lib/time.ts`
- Test: `tests/lib/time.test.ts`

**Interfaces:**
- Produces:
  - `type DayType = 'weekday' | 'friday' | 'saturday' | 'sunday'`
  - `interface TorontoParts { dateISO: string; dow: 0|1|2|3|4|5|6; minutes: number; halfHour: number }` (`minutes` since local midnight, `halfHour = floor(minutes/30)`, 0–47)
  - `torontoParts(d: Date): TorontoParts`
  - `fromTorontoLocal(s: string): Date`: accepts `"YYYY-MM-DD HH:MM[:SS]"` or `"YYYY-MM-DDTHH:MM"`, interpreted as Toronto wall time
  - `addDaysISO(dateISO: string, n: number): string`
  - `dayTypeOf(parts: TorontoParts, holidays: readonly string[]): DayType` (holiday → `'sunday'`)

- [ ] **Step 1: Scaffold.** Run `npx create-next-app@latest . --ts --app --eslint --no-tailwind --no-src-dir --import-alias "@/*" --use-npm` in the repo root. If it refuses because `docs/` exists, scaffold into a temp folder and move the files in. Add `vitest`, `zod`. Add scripts: `"test": "vitest run"`, `"typecheck": "tsc --noEmit"`. Set `engines.node` to `>=22`.
- [ ] **Step 2: Vitest config.** `vitest.config.ts` with the `@/` alias and `setupFiles: ['tests/setup.ts']`. `tests/setup.ts` sets `process.env.TZ = 'UTC'`. Also set `TZ=UTC` in the `test` script (`cross-env` or a Node `--env` flag), so it applies before `Date` initialises.
- [ ] **Step 3: Write the failing tests** in `tests/lib/time.test.ts`:

```ts
expect(torontoParts(new Date('2026-12-16T15:30:00Z'))).toEqual({ dateISO: '2026-12-16', dow: 3, minutes: 630, halfHour: 21 });
expect(torontoParts(new Date('2026-12-17T05:30:00Z')).dateISO).toBe('2026-12-17'); // 00:30 local
expect(fromTorontoLocal('2026-12-16 10:00:00').toISOString()).toBe('2026-12-16T15:00:00.000Z');
expect(fromTorontoLocal('2026-07-01T10:00').toISOString()).toBe('2026-07-01T14:00:00.000Z');
// DST spring forward 2027-03-14: 03:00 local is EDT
expect(fromTorontoLocal('2027-03-14 03:00:00').toISOString()).toBe('2027-03-14T07:00:00.000Z');
// DST fall back 2026-11-01: 12:00 local is EST
expect(torontoParts(new Date('2026-11-01T17:00:00Z')).minutes).toBe(720);
expect(addDaysISO('2026-12-31', 1)).toBe('2027-01-01');
expect(dayTypeOf(torontoParts(new Date('2026-12-18T15:00:00Z')), [])).toBe('friday');
expect(dayTypeOf(torontoParts(new Date('2026-12-25T15:00:00Z')), ['2026-12-25'])).toBe('sunday');
```

- [ ] **Step 4: Run** `npm test`. Expected: FAIL (module not found).
- [ ] **Step 5: Implement `lib/time.ts`** with `Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', … }).formatToParts`. `fromTorontoLocal`: guess the UTC time, then correct by the zone offset found at that instant (two passes, to handle DST).
- [ ] **Step 6: Run** `npm test && npm run typecheck && npm run lint`. Expected: all pass.
- [ ] **Step 7: CI.** `.github/workflows/ci.yml` runs on push and pull_request: Node 22, `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
- [ ] **Step 8: Commit** `git commit -m "Scaffold Next.js app, CI, and Toronto time helpers"`.

---

### Task 2: Academic calendar and phases

**Files:**
- Create: `data/calendar.ts`, `lib/phase.ts`
- Test: `tests/lib/phase.test.ts`, `tests/data/calendar.test.ts`

**Interfaces:**
- Consumes: `addDaysISO` (Task 1)
- Produces:
  - `type Phase = 'term-start' | 'regular' | 'midterms' | 'reading-week' | 'exam-eve' | 'final-exams' | 'holiday-closure' | 'summer'`
  - `interface PhaseRange { phase: Phase; start: string; end: string }` (inclusive ISO dates)
  - `ACADEMIC_CALENDAR: readonly PhaseRange[]`, `HOLIDAYS: readonly string[]`
  - `phaseAt(dateISO: string, cal?: readonly PhaseRange[]): Phase`: first matching range, else `'regular'`
  - `PHASE_LABEL: Record<Phase, string | null>`: the `why` text, e.g. `'final-exams' → 'Exam season'`, `'regular' → null`

- [ ] **Step 1: Research.** Get Western's 2026–27 sessional dates from the Western Academic Calendar ("Sessional Dates", academiccalendar.uwo.ca) and Ontario statutory holidays. Cover 2026-09-01 through 2027-08-31: term-start (first 2 weeks of each term), fall and winter reading weeks, midterm windows (mid-October and February–early March, approximate if unpublished, with a comment saying so), exam-eve (5 days before each exam period), final exams (Dec and Apr), holiday closure (late Dec–early Jan, using library closure dates if published), and summer (May–Aug). Put the source URL in a comment.
- [ ] **Step 2: Write the failing tests:**

```ts
// tests/lib/phase.test.ts uses a synthetic calendar
const cal = [{ phase: 'final-exams', start: '2026-12-09', end: '2026-12-22' }] as const;
expect(phaseAt('2026-12-16', cal)).toBe('final-exams');
expect(phaseAt('2026-12-22', cal)).toBe('final-exams'); // inclusive end
expect(phaseAt('2026-12-23', cal)).toBe('regular');
// tests/data/calendar.test.ts checks the real data
test('ranges are sorted, non-overlapping, and cover 2026-09-01..2027-08-31 with no gaps', …);
test('every HOLIDAYS entry is a valid ISO date', …);
```

- [ ] **Step 3: Run** `npm test`. Expected: FAIL.
- [ ] **Step 4: Implement** `lib/phase.ts` and fill `data/calendar.ts` (using `'regular'` ranges to fill gaps, so the coverage test passes).
- [ ] **Step 5: Run** `npm test`. Expected: PASS.
- [ ] **Step 6: Commit** `git commit -m "Add academic calendar phases"`.

---

### Task 3: Opening hours (LibCal hours feed + static schedules)

**Verified source:** `GET https://calendar.lib.uwo.ca/api_hours_grid.php?format=json&weeks=2` returns `{ locations: [{ lid, name, lat, long, weeks: [{ Sunday: { date, times: { status, hours: [{from, to}] } }, … }] }] }`. Times look like `"8am"`, `"4:30pm"`, `"12am"`. Seen statuses: `open`, `closed`. LibCal can also return `24hours`, `ByApp`, `text`, `not-set`. Hours-feed `lid`s: Archives 2994, Business 2995, Education 2996, Law 2997, Music 2998, Taylor 3000, Weldon 3003. (Ignore 6316 Chat and 8326 Info Desk.)

**Files:**
- Create: `lib/hours.ts`, `lib/libcal/hours.ts`, `data/hours.ts`, `tests/fixtures/libcal-hours.json`
- Test: `tests/lib/hours.test.ts`, `tests/lib/libcal-hours.test.ts`

**Interfaces:**
- Consumes: `fromTorontoLocal`, `torontoParts`, `addDaysISO` (Task 1)
- Produces:
  - `interface Interval { from: string; to: string }` (`"HH:MM"` 24h. `to <= from` means the interval ends the next day. `"00:00"→"24:00"` is all day)
  - `type DayHours = Interval[] | null | 'unknown'` (null = closed)
  - `type HoursLookup = (dateISO: string) => DayHours`
  - `interface OpenState { known: boolean; open: boolean; opensAt?: Date; closesAt?: Date }`
  - `openState(lookup: HoursLookup, at: Date): OpenState`: checks the previous day's overnight intervals too, and searches up to 7 days ahead for `opensAt`
  - `HoursRef = { source: 'libcal'; lid: number } | { source: 'static'; scheduleId: string }`
  - `interface StaticSchedule { id: string; weekly: Record<0|1|2|3|4|5|6, Interval[] | null>; overrides?: Record<string, Interval[] | null> }`, with `STATIC_SCHEDULES: Record<string, StaticSchedule>` in `data/hours.ts`
  - `staticLookup(s: StaticSchedule): HoursLookup`
  - `parseLibcalHours(json: unknown): Map<number, Map<string, DayHours>>` (Zod. `24hours` → `[{from:'00:00',to:'24:00'}]`. Unknown statuses → `'unknown'`)
  - `fetchLibcalHours(fetchImpl?: typeof fetch): Promise<Map<number, Map<string, DayHours>> | null>` (null on any failure)
  - `libcalLookup(map: Map<number, Map<string, DayHours>> | null, lid: number): HoursLookup` (missing → `'unknown'`)

- [ ] **Step 1: Capture the fixture** with `curl -s -A "LibWestern/0.1 (+https://github.com/abdul-cl/LibWestern)" "https://calendar.lib.uwo.ca/api_hours_grid.php?format=json&weeks=2" -o tests/fixtures/libcal-hours.json`. Add a hand-edited location with `status: "24hours"` and one with `status: "text"`, to test those cases. The dates in the assertions below come from a capture on 2026-12-16 (Weldon Mon 8am–1am, Taylor Mon 9am–12am). If your capture covers other weeks, swap in a Monday from your fixture and assert whatever hours it actually shows. The same goes for the grid fixture in Task 6 and the room count in Task 4.
- [ ] **Step 2: Write the failing tests:**

```ts
const weldon: HoursLookup = d => [{ from: '08:00', to: '01:00' }];
// Review Focus 1: past midnight
expect(openState(weldon, fromTorontoLocal('2026-12-15 00:30')).open).toBe(true);
expect(openState(weldon, fromTorontoLocal('2026-12-15 00:30')).closesAt).toEqual(fromTorontoLocal('2026-12-15 01:00'));
expect(openState(weldon, fromTorontoLocal('2026-12-15 03:00'))).toMatchObject({ open: false, opensAt: fromTorontoLocal('2026-12-15 08:00') });
// Review Focus 2: DST fall-back night, still open at 00:30
expect(openState(weldon, fromTorontoLocal('2026-11-01 00:30')).open).toBe(true);
expect(openState(() => null, new Date()).open).toBe(false);
expect(openState(() => 'unknown', new Date())).toMatchObject({ known: false });
// parser
const m = parseLibcalHours(fixture);
expect(m.get(3003)?.get('2026-12-14')).toEqual([{ from: '08:00', to: '01:00' }]);
expect(m.get(3000)?.get('2026-12-14')).toEqual([{ from: '09:00', to: '00:00' }]); // "12am" close = midnight
// plus: 24hours → all day; text → 'unknown'; garbage input → throws; fetchLibcalHours returns null on 500/HTML
```

- [ ] **Step 3: Run** `npm test`. Expected: FAIL.
- [ ] **Step 4: Implement** `lib/hours.ts`, `lib/libcal/hours.ts`, and `data/hours.ts` (at least a `ucc` and a `default-academic` schedule; research real hours where published and comment the source).
- [ ] **Step 5: Run** `npm test`. Expected: PASS.
- [ ] **Step 6: Commit** `git commit -m "Add opening-hours resolution with LibCal hours feed"`.

---

### Task 4: Buildings, spot catalogue, and room sync

**Verified LibCal spaces data:** grid `lid`s Business **1347**, Taylor **1348**, Weldon **1349**. Room names live in the `allspaces` HTML as `resourceNameIdMap["eid_N"] = "…"` (with ` ` escapes), and each resource block has `eid:`, `gid:`, `lid:`, `grouping:`, `capacity:`.

**Files:**
- Create: `scripts/sync-rooms.ts`, `data/rooms.generated.ts`, `data/buildings.ts`, `data/spots.ts`; extend `lib/types.ts`
- Test: `tests/data/spots.test.ts`, `tests/scripts/sync-rooms.test.ts`, `tests/fixtures/allspaces.html`

**Interfaces:**
- Consumes: `HoursRef` (Task 3)
- Produces (in `lib/types.ts`):
  - `type SpotKind = 'library-floor' | 'bookable-room' | 'informal'`, `type Noise = 'silent' | 'quiet' | 'social'`, `type Confidence = 'low' | 'medium' | 'high'`
  - `type ProfileId = 'big-library' | 'quiet-library' | 'small-library' | 'student-centre' | 'faculty-lounge' | 'lecture-hall'`
  - `type Amenity = 'outlets' | 'food-allowed' | 'whiteboards' | 'computers' | 'printing' | 'natural-light'`
  - `type Vibe = 'sunny' | 'cozy' | 'late-night' | 'group-friendly' | 'food-nearby'`
  - `interface LatLng { lat: number; lng: number }`
  - `interface Building { id: string; name: string; coords: LatLng; hours: HoursRef; isLibrary: boolean; spacesLid?: number }`
  - `interface LibcalRoom { eid: number; lid: number; name: string; capacity: number; grouping: string }`
  - `interface Spot { id: string; name: string; buildingId: string; floor: string; level?: number; kind: SpotKind; seats: number; seatsSource: 'official' | 'estimated'; noise: Noise; amenities: Amenity[]; profile: ProfileId; floorWeight?: number; libcal?: { lid: number; eid: number }; closed?: { until?: string; reason: string }; confidence: Confidence; tip?: string; gem?: boolean; vibe?: Vibe[]; groupMax?: number; coords?: LatLng }` (coords default to the building's)
  - `BUILDINGS: readonly Building[]`, `SPOTS: readonly Spot[]`, `LIBCAL_ROOMS: readonly LibcalRoom[]`
  - `parseAllspaces(html: string): LibcalRoom[]` (exported from `scripts/sync-rooms.ts`)

- [ ] **Step 1: Capture the fixture.** `curl -s -A "<UA>" https://calendar.lib.uwo.ca/allspaces -o tests/fixtures/allspaces.html`.
- [ ] **Step 2: Write the failing sync test:**

```ts
const rooms = parseAllspaces(html);
expect(rooms).toHaveLength(36);
expect(rooms.find(r => r.eid === 9331)).toEqual({ eid: 9331, lid: 1347, name: 'Blackburn 2251C', capacity: 8, grouping: 'Business Library Study Rooms' });
expect(rooms.filter(r => r.lid === 1349)).toHaveLength(17);
```

- [ ] **Step 3: Implement `parseAllspaces`** plus a CLI entry (`npx tsx scripts/sync-rooms.ts`) that fetches `allspaces` and writes `data/rooms.generated.ts`. Run it and commit the generated file. Add `"sync:rooms"` to package.json.
- [ ] **Step 4: Research and write `data/buildings.ts` + `data/spots.ts`.**
  - Library buildings take coords and `hours: { source: 'libcal', lid }` from the hours feed (Weldon 3003 @ 43.007832,-81.275514 · Taylor 3000 @ 43.011119,-81.273465 · Business 2995 @ 43.003991,-81.278522 · Law 2997 @ 43.006335,-81.276403 · Music 2998 @ 43.007086,-81.270719 · Education 2996 @ 42.999922,-81.277960 · Archives 2994 @ 43.007318,-81.275629). `spacesLid`: Weldon 1349, Taylor 1348, Business 1347.
  - Library floors: one `library-floor` spot per public floor of each library (use Western Libraries floor plans for floor names and seat counts. Weldon ≈1,100 seats and Taylor ≈1,300 seats in total, per the 2021 Western Libraries notice). No Weldon floors are closed (owner, 2026-12-16).
  - Bookable rooms: one `bookable-room` spot per `LIBCAL_ROOMS` entry, with `seats = capacity` and `confidence: 'high'`. Floors: Weldon `M2–M6` → "Mezzanine", `240`/`245*` → "2nd", `342` → "3rd", `441` → "4th", `17A/B`, Scholars Lab, Family Room → confirm on `https://calendar.lib.uwo.ca/space/<eid>`. Taylor rooms `154–171` and tables → confirm on the space page. Business `2251*` → "2nd".
  - Affiliates (Huron, King's, Brescia libraries) and informal spots (UCC, Social Science Centre, WIRB, Physics & Astronomy, Spencer Engineering Building, Ivey, Rec Centre lounges, open lecture halls, and any found in the 2026 Ivey HBA "best study spots" post or student guides) get `tip`, `vibe`, `gem` (for lesser-known ones), `groupMax`, and `confidence: 'low'` unless sourced. Building coords come from Western's campus map. Comment every source.
- [ ] **Step 5: Write the catalogue validation tests:**

```ts
test('spot ids are unique slugs', …);
test('every spot.buildingId exists; every building has coords inside lat 42.995–43.016, lng -81.285–-81.265', …);
test('every bookable-room spot has libcal.eid present in LIBCAL_ROOMS and vice versa', …);
test('every static hours ref exists in STATIC_SCHEDULES', …);
test('at least one informal spot is gem: true and every informal spot has a tip', …);
test('every library in the hours feed except Chat/Info Desk has at least one library-floor spot', …);
```

- [ ] **Step 6: Run** `npm test`. Expected: PASS.
- [ ] **Step 7: Commit** `git commit -m "Add buildings, spot catalogue, and LibCal room sync"`.

---

### Task 5: Seat-chance estimator

**Files:**
- Create: `lib/estimate/config.ts`, `lib/estimate/estimate.ts`
- Test: `tests/lib/estimate.test.ts`

**Interfaces:**
- Consumes: `Spot`, `ProfileId`, `Confidence` (Task 4). `Phase`, `PHASE_LABEL` (Task 2). `DayType` (Task 1). `OpenState` (Task 3).
- Produces:
  - `type Label = 'Lots of space' | 'Filling up' | 'Tight' | 'Very unlikely' | 'Closed'`
  - `interface Estimate { status: 'open' | 'closed' | 'unknown-hours'; percent: number | null; label: Label; confidence: Confidence; why: string[]; opensAt?: string; closesAt?: string }` (ISO strings)
  - `interface LiveSignal { bookedRatio: number; normalRatio: number; hoursAhead: number }`
  - `interface EstimateContext { at: Date; phase: Phase; dayType: DayType; halfHour: number; open: OpenState; signal?: LiveSignal }`
  - `estimateSpot(spot: Spot, ctx: EstimateContext): Estimate` (for `library-floor` and `informal`)
  - `estimateBookable(free: boolean | null, open: OpenState): Estimate` (`null` = no live data → `percent: null`, `confidence: 'low'`, why `['Live room data unavailable']`)
  - `forecast(spot: Spot, from: Date, ctxAt: (d: Date) => EstimateContext): { at: string; percent: number | null; label: Label }[]` (every 30 min until `closesAt`, max 48 points)
  - `config.ts`: `PROFILES: Record<ProfileId, Record<DayType, number[]>>` (48 values each, 0–1), `PHASE_MULTIPLIER: Record<Phase, number>`, `LIVE_GAIN`, `LIVE_MAX_NUDGE`, `LIVE_FADE_HOURS`, `NORMAL_BOOKED_RATIO`, `FIND_SCALE`, `MAX_OCCUPANCY`, `LABEL_THRESHOLDS`

**Pinned values** (`config.ts`): `PHASE_MULTIPLIER = { 'term-start': 0.85, regular: 1.0, midterms: 1.25, 'reading-week': 0.5, 'exam-eve': 1.35, 'final-exams': 1.5, 'holiday-closure': 0.2, summer: 0.35 }`, `LIVE_GAIN = 0.5`, `LIVE_MAX_NUDGE = 0.20`, `LIVE_FADE_HOURS = 4`, `NORMAL_BOOKED_RATIO = 0.5`, `FIND_SCALE = 8`, `MAX_OCCUPANCY = 0.98`, `LABEL_THRESHOLDS = { lots: 70, filling: 40, tight: 15 }`. Profile curves are hand-authored by the builder (spec section 9).

**Algorithm** (`estimateSpot`):

```
if spot.closed (and until missing or > at): Closed, why [closed.reason]
if !open.known: occupancy as below, status 'unknown-hours', confidence lowered one step, why += 'Hours unavailable'
else if !open.open: Closed with opensAt
occ0  = PROFILES[profile][dayType][halfHour]
occ   = occ0 * PHASE_MULTIPLIER[phase] * (floorWeight ?? 1)
nudge = signal ? clamp((bookedRatio - normalRatio) * LIVE_GAIN, -MAX, +MAX) * max(0, 1 - hoursAhead / LIVE_FADE_HOURS) : 0
occ   = clamp(occ + nudge, 0, MAX_OCCUPANCY)
percent = round(100 * (1 - exp(-(seats * (1 - occ)) / FIND_SCALE)))
label from thresholds (>=70 lots, >=40 filling, >=15 tight, else very unlikely)
why: PHASE_LABEL[phase] if non-null; `Rooms here ${round(bookedRatio*100)}% booked` if |nudge| >= 0.05;
     'Usually busy at this hour' if occ0 >= 0.7; 'Usually quiet at this hour' if occ0 <= 0.25
```

- [ ] **Step 1: Write the failing tests** (build specs with a helper `spotWith({ seats, profile, … })`, and stub `PROFILES` values through a test-only profile override or by picking `halfHour`s whose real values you assert first):

```ts
test('closed spot overrides everything', () => expect(estimateSpot(spotWith({ closed: { reason: 'Renovation' } }), ctx()).label).toBe('Closed'));
test('outside hours → Closed with opensAt', …);
test('big floor at 85% occupancy still has space; small lounge mostly not', () => {
  // with occ forced to 0.85: 400 seats → percent 100; 20 seats → percent 31
});
test('final-exams raises occupancy vs regular (lower percent, same inputs)', …);
test('nudge capped at ±20 points and zero at hoursAhead >= 4', …);
test('why includes "Exam season" during final-exams and "Rooms here 90% booked" for a strong signal', …);
test('occupancy never exceeds 0.98 (percent > 0 for seats >= 1)', …);
test('unknown hours → status unknown-hours, confidence lowered one step', …);
test('every PROFILES curve has 48 values in [0,1]; big-library weekday peak between halfHour 22 and 32 is >= 0.7', …);
test('forecast stops at closesAt and has 30-minute steps', …);
test('estimateBookable(true) → 100 / Lots of space / high; false → 0 / Very unlikely; null → percent null, low', …);
```

- [ ] **Step 2: Run** `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement** `config.ts` (with the curves) and `estimate.ts`.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add seat-chance estimator and forecast"`.

---

### Task 6: LibCal availability grid, room summaries, cache

**Verified endpoint:** `POST https://calendar.lib.uwo.ca/spaces/availability/grid`, form body `lid=<lid>&gid=0&eid=-1&seat=0&seatId=0&zone=0&start=<date>&end=<date+1>&pageIndex=0&pageSize=50`. Response `{ slots: [{ start: "YYYY-MM-DD HH:MM:SS", end, itemId, checksum, className? }] }` in Toronto local time. No `className` = free, any `className` (seen: `s-lc-eq-checkout`) = unavailable. For today, only slots from roughly now to closing come back.

**Files:**
- Create: `lib/cache.ts`, `lib/libcal/grid.ts`, `tests/fixtures/grid-1349.json`, `tests/fixtures/grid-empty.json`
- Test: `tests/lib/cache.test.ts`, `tests/lib/libcal-grid.test.ts`

**Interfaces:**
- Consumes: `fromTorontoLocal`, `addDaysISO` (Task 1). `LibcalRoom` (Task 4).
- Produces:
  - `cached<T>(key: string, ttlMs: number, fn: () => Promise<T>, opts?: { failTtlMs?: number; isFailure?: (v: T) => boolean }): Promise<T>` (dedupes concurrent calls. `__resetCache()` for tests)
  - `interface GridSlot { start: string; end: string; itemId: number; booked: boolean }`
  - `parseGrid(json: unknown): GridSlot[]` (Zod. Throws `LibcalShapeError`)
  - `type GridResult = { ok: true; slots: GridSlot[] } | { ok: false; reason: string }`
  - `fetchGrid(lid: number, dateISO: string, fetchImpl?: typeof fetch): Promise<GridResult>` (cached 180 s per `grid:${lid}:${date}`, failures 60 s. Never throws)
  - `interface RoomStatus { eid: number; lid: number; name: string; capacity: number; freeNow: boolean; freeUntil: string | null; nextFreeAt: string | null; freeBlocks: { start: string; end: string }[]; bookUrl: string }` (ISO strings. `bookUrl = https://calendar.lib.uwo.ca/space/${eid}`, verified to resolve)
  - `summarizeRooms(slots: GridSlot[], rooms: readonly LibcalRoom[], at: Date): RoomStatus[]` (every room in `rooms` for that lid appears, even with no slots)
  - `bookedRatio(slots: GridSlot[], at: Date, windowMinutes?: number): number | null` (default 120. Ratio of booked slots starting in `[at, at+window)`. `null` if none)

- [ ] **Step 1: Capture fixtures** with the curl POST above for `lid=1349`, and write `grid-empty.json` as `{"slots":[]}`.
- [ ] **Step 2: Write the failing tests:**

```ts
// cache
test('second call within ttl does not invoke fn; concurrent calls share one promise; failures expire after failTtlMs', …);
// grid
test('parseGrid maps missing className to booked:false and s-lc-eq-checkout to booked:true', …);
test('parseGrid throws LibcalShapeError on {} and on HTML string', …);
test('fetchGrid returns {ok:false} on 500, on HTML body, on network error, and sends User-Agent + Referer', …); // fake fetchImpl
test('summarizeRooms: free run → freeNow true, freeUntil = end of contiguous free run', …);
test('summarizeRooms: booked now → nextFreeAt = start of first later free slot; none → null', …);
test('summarizeRooms: room with no slots → freeNow false, nextFreeAt null', …);
test('bookedRatio over fixture window; null for empty slots', …);
```

- [ ] **Step 3: Run** `npm test`. Expected: FAIL.
- [ ] **Step 4: Implement** `lib/cache.ts` and `lib/libcal/grid.ts`. Wrap `fetchLibcalHours` (Task 3) in `cached('hours', 6 * 3600_000, …)` too.
- [ ] **Step 5: Run** `npm test`. Expected: PASS.
- [ ] **Step 6: Commit** `git commit -m "Add LibCal availability client with caching"`.

---

### Task 7: Recommendations and alternatives

**Files:**
- Create: `lib/recommend.ts`
- Test: `tests/lib/recommend.test.ts`

**Interfaces:**
- Consumes: `Spot`, `Building`, `LatLng`, `Noise` (Task 4). `Estimate`, `Label` (Task 5). `RoomStatus` (Task 6).
- Produces:
  - `interface Candidate { spot: Spot; building: Building; estimate: Estimate; room?: RoomStatus }`
  - `interface RecommendQuery { from?: LatLng; noise?: Noise; group?: number; outlets?: boolean; food?: boolean; noLibraries?: boolean; limit?: number }` (limit default 5, max 20)
  - `interface Recommendation { spotId: string; score: number; walkMinutes: number | null; reason: string }`
  - `walkMinutes(a: LatLng, b: LatLng): number` (haversine metres × 1.3 ÷ 80, `Math.ceil`, min 1)
  - `recommend(cands: readonly Candidate[], q: RecommendQuery): Recommendation[]`
  - `alternativesFor(spotId: string, cands: readonly Candidate[]): Recommendation[]` (top 3, origin = that spot's coords. Only candidates labelled `Lots of space` or `Filling up`. Excludes the spot itself and other floors of its building)

**Scoring (pinned):**

```
exclude: status === 'closed'; percent === null; percent < 15;   (unknown-hours with a percent stays, so recommendations survive an hours-feed outage)
         noLibraries && building.isLibrary; outlets && !amenities.includes('outlets');
         food && !amenities.includes('food-allowed'); group > 1 && (groupMax ?? Infinity) < group;
         group > 1 && noise === 'silent'; bookable-room && !room?.freeNow; bookable-room && room.capacity < (group ?? 1)
score  = (percent / 100) * {high: 1.0, medium: 0.85, low: 0.7}[confidence]
       - 0.02 * walkMinutes (if from given)
       + noise match: same 0.15, opposite (silent↔social) -0.3, else 0
       + 0.3 if bookable-room free and group > 1
       + 0.1 if gem
reason = parts joined ' · ': `${walk} min walk` (if from); noise;
         rooms: `free until ${h:mm a}` | label phrase {Lots: 'usually has space at this hour', Filling: 'some space likely', Tight: 'might be tight'};
         'hidden gem' if gem
sort desc by score, tie → shorter walk, then id
```

- [ ] **Step 1: Write the failing tests:**

```ts
expect(walkMinutes({ lat: 43.007832, lng: -81.275514 }, { lat: 43.011119, lng: -81.273465 })).toBe(7); // Weldon→Taylor ≈ 405 m
test('closed and very-unlikely candidates are excluded; all closed → []', …); // Review Focus 5
test('noLibraries drops library buildings', …);
test('group of 4 prefers a free 6-seat bookable room over a quiet lounge; excludes silent spots', …);
test('gem boost breaks a near-tie', …);
test('reason format: "4 min walk · quiet · usually has space at this hour · hidden gem"', …);
test('alternativesFor excludes the spot itself and same-building floors and returns <= 3', …);
test('limit is capped at 20', …);
```

- [ ] **Step 2: Run** `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement** `lib/recommend.ts`.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add recommendations and alternatives"`.

---

### Task 8: Service layer and API routes

**Files:**
- Create: `lib/service.ts`, `lib/api/params.ts`, `app/api/spots/route.ts`, `app/api/spots/[id]/route.ts`, `app/api/rooms/route.ts`, `app/api/recommend/route.ts`
- Test: `tests/lib/service.test.ts`, `tests/lib/params.test.ts`

**Interfaces:**
- Consumes: everything above.
- Produces:
  - `interface Deps { fetchGrid: typeof fetchGrid; fetchHours: () => Promise<Map<number, Map<string, DayHours>> | null>; now: () => Date }` and `defaultDeps`
  - `interface SpotView { spot: Spot & { coords: LatLng }; building: { id: string; name: string }; estimate: Estimate; rooms?: { free: number; total: number; liveAvailable: boolean }; alternatives?: Recommendation[] }`
  - `interface SpotDetail extends SpotView { forecast: ReturnType<typeof forecast>; roomStatuses?: RoomStatus[] }`
  - `getSpotsView(at: Date, deps?: Deps): Promise<SpotView[]>`
  - `getSpotDetail(id: string, at: Date, deps?: Deps): Promise<SpotDetail | null>`
  - `getRooms(lid: number, dateISO: string, deps?: Deps): Promise<{ liveAvailable: boolean; rooms: RoomStatus[] }>`
  - `getRecommendations(q: RecommendQuery & { fromSpotId?: string }, at: Date, deps?: Deps): Promise<Recommendation[]>`
  - `parseAt(raw: string | null, now: Date): { ok: true; at: Date } | { ok: false; error: string }`
  - `recommendQuerySchema` (Zod. Accepts `from=<spotId>` or `from=<lat>,<lng>`, `noise`, `group`, `outlets`, `food`, `noLibraries`, `limit`, `at`)

**Composition rules:**
- Per request: get hours once and phase/dayType once. Fetch grids only for buildings with `spacesLid`, only when `at` is ≤ 7 days ahead, and in parallel.
- Live signal: `bookedRatio(slots, at)`, `normalRatio = NORMAL_BOOKED_RATIO`, `hoursAhead = max(0, (at − now)/3.6e6)`.
- Bookable-room spots use `estimateBookable(room?.freeNow ?? null, open)`. The building's `library-floor` views get `rooms` counts.
- `alternatives` is set on a view only when its label is `Tight` or `Very unlikely`.
- Routes return JSON with `Cache-Control: s-maxage=60, stale-while-revalidate=120`. A bad `at` or bad query gives `400 { error }`. An unknown id gives 404.

- [ ] **Step 1: Write the failing tests** (fake `Deps`, fixed `now = 2026-12-16T15:30:00Z`):

```ts
expect(parseAt(null, now)).toEqual({ ok: true, at: now });
expect(parseAt('2026-12-15T10:00:00-05:00', now).ok).toBe(true);     // within 1 day back
expect(parseAt('2026-12-14T00:00:00Z', now).ok).toBe(false);         // > 1 day back
expect(parseAt('2027-01-20T00:00:00Z', now).ok).toBe(false);         // > 30 days ahead
expect(parseAt('not-a-date', now).ok).toBe(false);
test('LibCal grid failure → every view still has an estimate; rooms.liveAvailable false; no throw', …); // Review Focus 4
test('empty slots on a holiday → rooms.free 0, liveAvailable true', …);
test('hours feed null → status unknown-hours, not Closed', …);
test('3am → every library-floor estimate Closed with opensAt; getRecommendations → []', …); // Review Focus 5
test('at 10 days ahead → fetchGrid not called', …);
test('Tight Weldon floor gets alternatives; Lots-of-space floor does not', …);
test('getSpotDetail returns forecast and roomStatuses; unknown id → null', …);
```

- [ ] **Step 2: Run** `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement** `lib/service.ts`, `lib/api/params.ts`, and the four route handlers (thin: parse → service → `Response.json`).
- [ ] **Step 4: Run** `npm test && npm run build`. Expected: PASS.
- [ ] **Step 5: Smoke test live.** `npm run dev`, then `curl -s localhost:3000/api/spots | head -c 600` and `curl -s "localhost:3000/api/recommend?from=weldon-2&noLibraries=true"`. Expected: JSON with estimates. Weldon/Taylor/Business show `rooms.liveAvailable: true`.
- [ ] **Step 6: Commit** `git commit -m "Add service layer and JSON API"`.

---

### Task 9: Snapshot collector, database, and cron

**Files:**
- Create: `db/schema.ts`, `db/store.ts`, `drizzle.config.ts`, `lib/collect/diff.ts`, `lib/collect/collect.ts`, `app/api/collect/route.ts`, `.github/workflows/collect.yml`, `.env.example`
- Test: `tests/lib/collect.test.ts`, `tests/db/store.test.ts`

**Interfaces:**
- Consumes: `fetchGrid`, `parseGrid`, `GridSlot`, `bookedRatio` (Task 6). `phaseAt`, `dayTypeOf`, `torontoParts` (Tasks 1–2).
- Produces:
  - Tables: `slot_changes(id serial pk, captured_at timestamptz not null, lid int, eid int, slot_start timestamptz, booked boolean)`, with an index on `(eid, slot_start, captured_at desc)`. `building_summaries(id serial pk, captured_at timestamptz, lid int, booked_ratio_next_2h real null, booked_ratio_today real null, phase text, day_type text, half_hour smallint)`.
  - `interface SlotChange { capturedAt: Date; lid: number; eid: number; slotStart: Date; booked: boolean }`
  - `interface BuildingSummary { capturedAt: Date; lid: number; bookedRatioNext2h: number | null; bookedRatioToday: number | null; phase: Phase; dayType: DayType; halfHour: number }`
  - `interface SnapshotStore { lastStatuses(lid: number, sinceISO: string): Promise<Map<string, boolean>>; insertChanges(rows: SlotChange[]): Promise<void>; insertSummary(row: BuildingSummary): Promise<void> }` (map key `${eid}|${slotStartISO}`)
  - `diffSlots(prev: Map<string, boolean>, slots: GridSlot[], lid: number, capturedAt: Date): SlotChange[]` (new key or changed `booked`)
  - `collect(store: SnapshotStore, deps: Pick<Deps, 'now'> & { fetchGrid: (lid: number, date: string) => Promise<GridResult> }): Promise<{ lid: number; changes: number; ok: boolean }[]>` (bypasses the cache: pass an uncached fetcher. One failing lid doesn't stop the others)
  - `drizzleStore(db): SnapshotStore`. `getDb()` uses `@neondatabase/serverless` with `DATABASE_URL`.
  - Route: `POST /api/collect`. Header `x-collect-secret` compared with `process.env.COLLECT_SECRET` using `crypto.timingSafeEqual`. Missing or mismatched → 401. Returns the `collect` result.

- [ ] **Step 1: Write the failing tests:**

```ts
test('diffSlots: first run stores every slot; unchanged second run stores 0; one flip stores 1', …);
test('collect writes one summary per lid with bookedRatio values and phase/dayType/halfHour', …); // fake store
test('collect continues when one lid fails and reports ok:false for it', …);
test('drizzleStore round-trip on pglite: insertChanges then lastStatuses returns latest per key', …);
test('POST /api/collect without or with wrong secret → 401', …); // import route handler, call with Request
```

- [ ] **Step 2: Run** `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement** the schema, store, diff, collect, and route. Add a `drizzle-kit` migration (`npx drizzle-kit generate`) and `"db:migrate"` script. `.env.example` lists `DATABASE_URL` and `COLLECT_SECRET`.
- [ ] **Step 4: Workflow.** `.github/workflows/collect.yml`: `on: schedule: - cron: '*/10 * * * *'` plus `workflow_dispatch`. Its step is `curl -fsS -X POST "$LIBWESTERN_URL/api/collect" -H "x-collect-secret: $COLLECT_SECRET"`, with both values taken from repo secrets.
- [ ] **Step 5: Run** `npm test && npm run build`. Expected: PASS.
- [ ] **Step 6: Commit** `git commit -m "Add booking snapshot collector and cron"`.

**Owner steps (not automated; these involve the owner's accounts):** create the Neon project and the Vercel project, set `DATABASE_URL` and `COLLECT_SECRET` in Vercel, run `npm run db:migrate` against Neon, and add `LIBWESTERN_URL` and `COLLECT_SECRET` as GitHub repo secrets. The implementer lists these in the README and the final report, and doesn't do them.

---

### Task 10: Check page and README

**Files:**
- Create: `app/page.tsx`, `README.md` (replace the scaffold's)
- Test: build + manual check

**Interfaces:**
- Consumes: `getSpotsView`, `parseAt` (Task 8).

- [ ] **Step 1: Implement `app/page.tsx`.** A server component (`dynamic = 'force-dynamic'`) that reads `searchParams.at`, calls `getSpotsView`, and renders a plain table grouped by building, then floor. Columns: name, kind, chance %, label, confidence, why, rooms free/total, open until/opens at. Add a `<form>` with `<input type="datetime-local" name="at">` (submitted as Toronto local time and converted with `fromTorontoLocal`). Minimal CSS only, since the map replaces this page.
- [ ] **Step 2: Verify.** Run `npm run build && npm start`, open `http://localhost:3000` and `http://localhost:3000/?at=2026-12-17T03:00`. Expected: the first shows estimates and live room counts for Weldon/Taylor/Business. The 3am view shows every library Closed with an opening time.
- [ ] **Step 3: README.** Cover: what it is, an architecture diagram (Mermaid: browser → Next API → service → {LibCal grid, LibCal hours, data/*} plus GitHub Actions → /api/collect → Neon), data sources with the verified endpoints, "How estimates work" (the formula from Task 5 in plain words, and that it's an estimate), recommendations, the snapshot pipeline, local setup, `npm run sync:rooms`, the owner setup steps from Task 9, and a note that the 3D map is the next phase.
- [ ] **Step 4: Run** `npm run lint && npm run typecheck && npm test && npm run build`. Expected: all pass.
- [ ] **Step 5: Commit** `git commit -m "Add data check page and README"`.

---

## Not in this plan (per spec)

- The 3D map UI, crowd reports, and affiliate-college live booking.
- `scripts/calibrate.ts`: it needs a few weeks of collected `building_summaries` first.
