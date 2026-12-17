# Campus Map (Frontend Phase 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A real 3D map of Western's campus as the home page: spot buildings glow and open a sticky hover panel with dropdown sections; multi-floor buildings split into seat-chance-coloured floor slabs.

**Architecture:** A one-off script pulls Western's buildings, roads, water and green space from OpenStreetMap, projects them to local metres, matches LibWestern buildings to footprints, and writes a committed `public/campus.json`. A client-side React Three Fiber scene renders it; a client hook polls the existing `/api/spots`; pure helpers (projection, grouping, geometry math, panel formatting) are unit-tested; 3D/visual behaviour is checked in the browser.

**Tech Stack:** Next.js 16 (App Router), TypeScript strict, three + @react-three/fiber + @react-three/drei, Vitest, existing JSON API.

**Spec:** `docs/superpowers/specs/2026-12-17-campus-map-design.md` (owner decisions + palette are binding).

## Global Constraints

- The backend (`lib/` modules other than the new `lib/map/`, `app/api/*`, `data/` except new map data files) is NOT changed. The map only consumes `/api/spots?at=`, `/api/spots/[id]?at=`, `/api/rooms?lid=&date=`, `/api/recommend?...` (response envelopes: `{at, spots}`, `{at, ...detail}`, `{lid, date, liveAvailable, rooms}`, `{at, recommendations}`).
- TypeScript `strict`; no `any` in `lib/`. Tests run under `TZ=UTC`; test output pristine.
- Times shown to users are Toronto time, formatted `Intl.DateTimeFormat('en-US', { timeZone: 'America/Toronto', hour: 'numeric', minute: '2-digit' })` passed through `asciiSpaces` (from `lib/recommend.ts`).
- Palette values exactly as the spec's "Palette" line, exported once from `lib/map/theme.ts` and mirrored as CSS variables.
- No API keys, paid services, or map tiles. OpenStreetMap data is ODbL: show "© OpenStreetMap contributors" on the map and in the README.
- Only new runtime deps: `three`, `@react-three/fiber`, `@react-three/drei` (+ `@types/three` dev). Look up current docs (Context7) for React 19 / Next 16 compatibility before writing against them.
- 3D runs client-only (`'use client'` + `next/dynamic` with `ssr: false`).
- `public/campus.json` ≤ 2.5 MB; coordinates rounded to 0.1 m.
- Panel opens on hover of a spot building (desktop, fine pointer) and stays until another spot building is hovered, Esc, its close button, or a click on empty map; touch (coarse pointer): tap opens a bottom sheet. Floor slabs only for buildings with ≥ 2 distinct floors.

## Review Focus

1. **OpenStreetMap is flaky** (Overpass returned 502 "at capacity" on 2026-12-17): the fetch script retries with backoff across mirrors and never overwrites `public/campus.json` with an empty/partial result. (Task 1)
2. **A LibWestern building that doesn't match a footprint** silently loses its interactivity: the script reports unmatched ids, overrides exist, and a test fails if any building that has spots is unmatched without an explicit, reasoned exemption. (Task 1)
3. **API down or slow:** the map still renders; markers show "—"; the panel says live data is unavailable instead of crashing or spinning forever. (Tasks 2, 4)
4. **Touch devices have no hover:** tap must open the panel; tapping empty map closes it. (Tasks 3, 4)
5. **Hover flicker:** moving from a building onto the panel (or across the gap between floor slabs) must not close/reopen the panel or collapse the floor stack. (Tasks 3, 4)

---

### Task 1: Campus data from OpenStreetMap

**Files:**
- Create: `lib/map/geo.ts`, `lib/map/types.ts`, `scripts/fetch-campus.ts`, `data/campus-overrides.ts`, `public/campus.json` (generated), `tests/lib/map/geo.test.ts`, `tests/scripts/fetch-campus.test.ts`, `tests/fixtures/overpass-campus.json` (small trimmed real response), `tests/data/campus.test.ts`
- Modify: `package.json` (script `"campus:fetch": "tsx scripts/fetch-campus.ts"`), `.gitignore` (add `.superpowers/`)

**Interfaces (produces):**
- `lib/map/types.ts`:
  ```ts
  export type XZ = [number, number];               // metres: x = east, z = south (north is −z)
  export interface CampusBuilding { osmId: string; name?: string; ring: XZ[]; holes?: XZ[][]; height: number; levels: number; campus: boolean; buildingId?: string }
  export interface CampusRoad { kind: 'major' | 'minor' | 'path'; width: number; line: XZ[] }
  export interface CampusArea { kind: 'grass' | 'pitch' | 'water' | 'campus'; ring: XZ[] }
  export interface CampusData { origin: { lat: number; lng: number }; bounds: { minX: number; maxX: number; minZ: number; maxZ: number }; buildings: CampusBuilding[]; roads: CampusRoad[]; areas: CampusArea[]; generatedAt: string; attribution: string }
  ```
- `lib/map/geo.ts`: `ORIGIN = { lat: 43.007832, lng: -81.275514 }` (Weldon); `project(lat, lng): XZ` with `x = (lng − ORIGIN.lng) · cos(ORIGIN.lat·π/180) · 111320`, `z = −(lat − ORIGIN.lat) · 110540`, rounded to 0.1; `centroid(ring): XZ`; `polygonArea(ring): number` (absolute m²); `pointInPolygon(p: XZ, ring: XZ[]): boolean`; `heightFromTags(tags: Record<string, string>): { height: number; levels: number }` — `height` tag in metres (accepts `"12"`, `"12 m"`), else `building:levels × 3.5`, else default levels 3 for `building` ∈ {university, college, school, library, public, civic} or any building inside a campus polygon, else 2; levels ≥ 1; when only `height` is known, `levels = max(1, round(height / 3.5))`.
- `scripts/fetch-campus.ts`: exports pure `buildCampusData(overpassJson: unknown, spotBuildings: readonly Building[], overrides: Record<string, string>): { data: CampusData; unmatched: string[] }`; CLI fetches and writes `public/campus.json`.
- `data/campus-overrides.ts`: `CAMPUS_OVERRIDES: Record<string, string>` (LibWestern building id → OSM id like `"way/123"`), `UNMATCHED_OK: Record<string, string>` (building id → reason).

**Rules:**
- Bounding box: south 42.9935, west −81.2950, north 43.0170, east −81.2540 (covers main campus, Huron, Brescia, King's).
- Overpass query (`[out:json][timeout:120]`, `out geom`): `way/relation[building]`, `way[highway~"^(primary|secondary|tertiary|residential|unclassified|service|footway|path|pedestrian|cycleway|steps)$"]`, `way/relation[landuse~"grass|recreation_ground"]`, `[leisure~"park|pitch|garden"]`, `[natural=water]`, `[waterway=riverbank]`, `[amenity=university]` polygons. Road kinds: primary/secondary/tertiary → `major` width 12; residential/unclassified/service → `minor` width 7; the rest → `path` width 3.
- Endpoints in order: `https://overpass-api.de/api/interpreter`, `https://overpass.private.coffee/api/interpreter`, `https://maps.mail.ru/osm/tools/overpass/api/interpreter`; up to 6 attempts total with backoff 5 s, 10 s, 20 s, 40 s…; send `User-Agent: LibWestern/0.1 (+https://github.com/abdul-cl/LibWestern)`. A non-JSON or element-less response counts as a failure. If every attempt fails, exit non-zero and leave the existing `public/campus.json` untouched.
- `campus: true` when the building's centroid is inside any `amenity=university` polygon; `areas` include those polygons as `kind: 'campus'`.
- Relations: use the first outer ring (+ inner rings as holes when present). Drop buildings with area < 15 m².
- Matching: only LibWestern buildings that have at least one spot in `SPOTS` (`data/spots.ts`). For each: override if present; else the footprint whose ring contains `project(building.coords)`; else the nearest footprint centroid within 80 m. A footprint gets at most one `buildingId` (if two would claim one, the nearer centroid wins and the other goes to `unmatched`). The CLI prints matched and unmatched lists.

- [ ] **Step 1: Write failing tests** — `geo.test.ts` (projection of ORIGIN is `[0,0]`; a point 0.001° north is about `z = −110.5`; `pointInPolygon` inside/outside/edge-of-concave; `centroid` of a square; `heightFromTags` cases: `{height:'12 m'}` → 12/3, `{ 'building:levels':'4' }` → 14/4, `{building:'university'}` → 10.5/3, `{building:'house'}` → 7/2); `fetch-campus.test.ts` with the trimmed fixture (roads classified with widths; a relation's outer ring used; tiny buildings dropped; matching by containment, by nearest-within-80 m, by override; a far building unmatched).
- [ ] **Step 2: Run** `npx cross-env TZ=UTC vitest run tests/lib/map tests/scripts/fetch-campus.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** `lib/map/types.ts`, `lib/map/geo.ts`, `scripts/fetch-campus.ts`, `data/campus-overrides.ts`.
- [ ] **Step 4: Run** the tests — expect PASS.
- [ ] **Step 5: Generate** `npm run campus:fetch`. Inspect the printed lists; add overrides (verify on openstreetmap.org which way is the building) until every spot building matches or is in `UNMATCHED_OK` with a reason. Re-run.
- [ ] **Step 6: Data test** `tests/data/campus.test.ts`: `public/campus.json` parses; > 100 buildings; ≥ 1 `campus` area; size ≤ 2.5 MB; every building id that has spots in `SPOTS` is either some footprint's `buildingId` or a key of `UNMATCHED_OK`; all coordinates within bounds.
- [ ] **Step 7: Full** `npm test`, `npm run typecheck`, `npm run lint` — pass. Add `.superpowers/` to `.gitignore`.
- [ ] **Step 8: Commit** "Add OpenStreetMap campus data pipeline".

---

### Task 2: Warm dark theme, page shell, data hook

**Files:**
- Create: `lib/map/theme.ts`, `lib/map/buildings.ts`, `lib/map/useSpots.ts`, `components/MapApp.tsx`, `components/TopBar.tsx`, `components/Legend.tsx`, `app/check/page.tsx`, `tests/lib/map/buildings.test.ts`, `tests/lib/map/theme.test.ts`
- Modify: `app/page.tsx` (becomes the map home), `app/globals.css` (CSS variables + base dark styles), `app/layout.tsx` (keep metadata; optional `next/font` Inter)

**Interfaces (produces):**
- `lib/map/theme.ts`: `THEME` (const object with keys `bg, ground, campusGround, road, path, grass, water, building, buildingEdge, contextBuilding, spot, spotHover, accent, text, muted, panel, border` = the spec's palette values), `STATUS_COLORS: Record<Label, string>` (Lots of space `#9cbf8e`, Filling up `#e0b25c`, Tight `#d9895b`, Very unlikely `#c4625a`, Closed `#6b6157`, Unknown `#8a8072`), `statusColor(label: Label): string`.
- `lib/map/buildings.ts`:
  ```ts
  export interface FloorSummary { floor: string; level: number; spotIds: string[]; estimate: Estimate; seats: number }
  export interface BuildingSummary { buildingId: string; name: string; multiFloor: boolean; floors: FloorSummary[]; best: Estimate; rooms?: { free: number; total: number; liveAvailable: boolean }; views: SpotView[] }
  export function floorLevel(floor: string, level?: number): number
  export function groupByBuilding(views: readonly SpotView[]): Map<string, BuildingSummary>
  ```
  Floors come from `library-floor` and `informal` views grouped by `spot.floor` (bookable rooms are not floors). `level` = `spot.level` if any view on that floor has one, else `floorLevel(name)`: basement/lower → −1, ground/main/1st/"1" → 0, mezzanine → 0.5, "2nd"/"2" → 1, "3rd"/"3" → 2, … (n-th → n−1); unknown names → 0. Floors sorted by level ascending. Floor estimate = the `library-floor` view's estimate if present, else the view with the highest percent (null percent counts as −1). `multiFloor` = at least 2 floors. `best` = the open (`status !== 'closed'`) floor estimate with the highest percent, else the first floor's estimate, else the first view's estimate (buildings with only bookable rooms). `rooms` = the first view's `rooms` that is present.
- `lib/map/useSpots.ts`: `'use client'` hook `useSpots(at: string | null): { views: SpotView[]; summaries: Map<string, BuildingSummary>; at: string | null; loading: boolean; error: string | null }` — fetches `/api/spots` (with `?at=` when set) on mount, when `at` changes, and every 60 s; aborts in-flight requests on change/unmount; keeps the last good data on error.
- `components/MapApp.tsx` (`'use client'`): owns `at`, `hoveredId`, `selectedId`, `campus` (fetched from `/campus.json`); renders `TopBar`, the map area (a placeholder `<div data-testid="map-area">` until Task 3), `Legend`, and a panel slot (empty until Task 4). Exposes props/contract used by Tasks 3–4: `onHover(buildingId | null)`, `onSelect(buildingId | null)`, `selectedId`.
- `app/check/page.tsx`: the current `app/page.tsx` check table moved here unchanged (its `?at=` form keeps working at `/check`). `app/page.tsx`: renders `MapApp` via `next/dynamic` (`ssr: false`).

- [ ] **Step 1: Failing tests** — `buildings.test.ts` (floorLevel cases incl. "Mezzanine", "4th", "Lower Level", "Ground", unknown; groupByBuilding with synthetic views: floors sorted, bookable rooms excluded from floors, library-floor estimate preferred, `best` skips closed floors, single-floor building `multiFloor:false`, rooms-only building gets `best` from its first view); `theme.test.ts` (every `Label` has a colour; THEME values equal the spec palette).
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS.
- [ ] **Step 5: Shell.** Top bar: brand ("Lib" text colour, "Western" accent), time control ("Now" button + `datetime-local` input → sets `at`), "Data table" link → `/check`; Legend with the six status colours; full-viewport dark layout using the CSS variables. `npm run dev` and confirm `/` shows the shell and `/check` shows the table.
- [ ] **Step 6: Full** `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` — pass. **Commit** "Add warm dark map shell, building grouping and spots hook".

---

### Task 3: 3D campus scene with hover and floor stacks

**Files:**
- Create: `components/map/CampusCanvas.tsx`, `components/map/Ground.tsx`, `components/map/SceneryBuildings.tsx`, `components/map/SpotBuilding.tsx`, `components/map/FloorStack.tsx`, `components/map/SpotMarker.tsx`, `lib/map/geometry.ts`, `tests/lib/map/geometry.test.ts`
- Modify: `components/MapApp.tsx` (mount the canvas in the map area), `package.json` (deps)

**Interfaces:**
- Consumes: `CampusData` (Task 1), `BuildingSummary`, `THEME`, `statusColor` (Task 2), MapApp's `onHover`, `onSelect`, `selectedId`.
- `lib/map/geometry.ts` (pure, no three imports): `ribbon(line: XZ[], width: number): { positions: number[]; indices: number[] }` (flat quad strip at y = 0.05, mitred joins clamped); `floorSlabs(height: number, count: number, exploded: number): { y: number; h: number }[]` (equal slab heights; slab gap = `exploded × 6` m, `exploded` ∈ [0,1]); `cameraStart(bounds): { position: [number, number, number]; target: [number, number, number] }` (target `[0,0,0]` = Weldon, position from the south-east at ~45° elevation, ~900 m away).
- `CampusCanvas` props: `{ campus: CampusData; summaries: Map<string, BuildingSummary>; hoveredId: string | null; selectedId: string | null; onHover(id: string | null): void; onSelect(id: string | null): void }`.

**Rules:**
- Ground plane `THEME.ground` sized to bounds + 300 m; `campus` areas tinted `campusGround`, grass/pitch `grass`, water `water`, roads as `ribbon` meshes (`road` for major/minor, `path` for paths). Soft warm lighting (hemisphere + one directional), subtle fog in `THEME.bg`.
- Scenery buildings (no `buildingId`, or a `buildingId` with no summary): extruded footprints merged into at most two geometries (campus → `building`, off-campus → `contextBuilding`), thin edges in `buildingEdge`. Not interactive.
- Spot buildings (footprint `buildingId` with a summary): individual meshes in `spot` sand, slightly emissive. On pointer over: `onHover(id)`, cursor pointer, colour `spotHover` + glow. On pointer out of every spot mesh: `onHover(null)` (MapApp keeps the panel sticky; that's Task 4). Click/tap: `onSelect(id)`. Click on empty ground: `onSelect(null)`.
- Multi-floor buildings (`summary.multiFloor`): render with `FloorStack` — one slab per floor using `floorSlabs(height, floors.length, exploded)`, each slab coloured `statusColor(floor.estimate.label)`. `exploded` animates toward 1 while the building is hovered or selected, back to 0 otherwise (damped, ~300 ms). Collapsed: the stack still shows thin coloured slabs with sand roof.
- Single-floor spot buildings: sand block with its roof tinted by `statusColor(best.label)`.
- `SpotMarker`: drei `Html` pill above each spot building: name + best percent ("—" when null), small dot in the status colour; clicking it = hovering/selecting its building.
- Controls: drei `MapControls` (damping on, `maxPolarAngle` 1.2 rad, `minDistance` 60, `maxDistance` 2600); camera from `cameraStart`; target clamped inside bounds.
- Performance: `dpr={[1, 2]}`; no per-frame allocations; geometries memoised.
- OSM attribution element "© OpenStreetMap contributors" in a map corner (link to https://www.openstreetmap.org/copyright).

- [ ] **Step 1: Failing tests** for `geometry.ts` (ribbon of a 2-point line has 4 vertices / 2 triangles and correct half-width offsets; right-angle join produces no NaN; `floorSlabs(30, 3, 0)` → `[{y:0,h:10},{y:10,h:10},{y:20,h:10}]`; `floorSlabs(30,3,1)` adds 6 m gaps; `cameraStart` target is `[0,0,0]`). **Step 2:** FAIL. **Step 3:** implement `geometry.ts`. **Step 4:** PASS.
- [ ] **Step 5:** Install deps (check docs first). Implement the components; mount in `MapApp`.
- [ ] **Step 6: Verify visually** with `npm run dev`: the campus renders with real shapes, river and roads; spot buildings glow on hover; Weldon/Taylor split into coloured floors on hover; markers show names and %. Take a screenshot if your tools allow and describe what you saw in the report.
- [ ] **Step 7:** `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` — pass. **Commit** "Add 3D campus scene with spot buildings and floor stacks".

---

### Task 4: Hover panel with dropdown sections

**Files:**
- Create: `components/panel/BuildingPanel.tsx`, `components/panel/Section.tsx`, `components/panel/FloorsSection.tsx`, `components/panel/RoomsSection.tsx`, `components/panel/BestTimeSection.tsx`, `components/panel/WhySection.tsx`, `components/panel/TryInsteadSection.tsx`, `components/panel/SpotInfoSection.tsx`, `lib/map/panel.ts`, `tests/lib/map/panel.test.ts`
- Modify: `components/MapApp.tsx` (panel state + mount), `README.md` (Campus map section)

**Interfaces:**
- Consumes: `BuildingSummary`, `STATUS_COLORS`/`statusColor`, `asciiSpaces`, the API routes.
- `lib/map/panel.ts` (pure): `mainSpot(summary): SpotView` (first library-floor view on the lowest floor, else first view); `formatTime(iso: string): string` (Toronto, en-US, asciiSpaces); `sparklinePath(points: { percent: number | null }[], width: number, height: number): string` (SVG path; null points break the line); `bestPoint(points): { index: number; percent: number } | null` (highest non-null percent); `panelOpenState(prev: string | null, event: { type: 'hover' | 'select' | 'close' | 'empty'; id?: string | null }): string | null` — hover with an id → that id; hover with null → keep prev (sticky); select → id; close/empty → null.

**Rules:**
- `MapApp` keeps `openId = panelOpenState(...)`. Desktop (`matchMedia('(pointer: fine)')`): docked right, 360 px, full height below the top bar. Coarse pointer: bottom sheet (max 70 vh, drag handle, scrolls). Esc closes. Pointer over the panel never closes it. The panel shows `summaries.get(openId)`; if the building has no summary (API down), it shows the building name and "Live data unavailable".
- Header: building name, "Open until …"/"Closed · opens …"/"Hours unknown" from the main spot's estimate, a status badge (best label + % in its colour), and "Estimate · confidence {best.confidence}".
- `Section` = accessible dropdown (button with `aria-expanded`, chevron, collapsible body). Default open: Floors (multi-floor) and Study rooms (if any); others collapsed.
- Floors (multi-floor only): one row per floor (top floor first) with a bar in its status colour, percent, label. Hovering a row highlights that slab (pass `highlightFloor` to the scene; optional if simple).
- Study rooms (only if the building has bookable rooms, i.e. `summary.rooms`): "x of y free" summary; on first expand fetch `/api/rooms?lid={lid}` (lid from the bookable spots' `libcal.lid`) — list rooms: name, seats, "free until …"/"next free …"/"booked", and a "Book" link (`bookUrl`, new tab). Loading and error states.
- Best time today: on first expand fetch `/api/spots/{mainSpot.id}?at=` → `forecast` → sparkline (`THEME.accent`) with the best point marked and "Best around {time} (est. {percent}%)"; "No forecast" if empty.
- Why we think this: the main spot's `why` list, confidence, and "Seat chance is an estimate, not a headcount."
- Try instead: the main spot's `alternatives` if present; else on expand fetch `/api/recommend?from={mainSpot.id}&limit=3`; each row: spot name (look up from `views`/`SPOTS` by id), walk minutes, reason; "Nothing better nearby right now" when empty.
- Spot info: for each non-room spot in the building: name, floor, noise, amenities, `tip`, `gem` badge ("hidden gem"), vibe tags.
- README: add a "Campus map" section (what it shows, hover/tap behaviour, `npm run campus:fetch` to regenerate `public/campus.json`, OSM ODbL attribution, the data table moved to `/check`).

- [ ] **Step 1: Failing tests** for `panel.ts` (`panelOpenState` sticky rules; `formatTime` → "3:00 PM" Toronto under TZ=UTC; `sparklinePath` breaks on null; `bestPoint` picks max; `mainSpot` prefers lowest library floor). **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS.
- [ ] **Step 5:** Build the panel + sections; wire into `MapApp`; README section.
- [ ] **Step 6: Verify visually** (`npm run dev`): hovering Weldon opens the panel and it stays while you move onto it; dropdowns open/close; rooms list and best-time load; Esc/close/empty-click closes; narrow the window to a phone width and confirm the bottom sheet layout.
- [ ] **Step 7:** `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` — pass. **Commit** "Add hover panel with dropdown sections".

---

## Not in this plan (per spec)
Search, filters, "find me a spot", routes, indoor room positions, accessibility audit, deployment.
