# Mobile Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A phone layout that is easy to navigate:
- the 3D map on top;
- a swipe-up sheet with a ranked, searchable list of study spots and each place's details;
- a simple time picker;
- a decluttered, lighter map.

The desktop layout stays unchanged.

**Architecture:**
- `MapApp` switches to a phone shell when `usePhoneLayout()` matches `PHONE_QUERY`.
- The phone shell reuses the map (`CampusCanvas`), the popup state machine (the chosen place is the pinned id) and the panel sections. The anchored popup and the Key chip don't render on phones.
- The sheet is a native scroll container with CSS scroll-snap stops. A passive, rAF-throttled scroll listener publishes the sheet's visible height as `--sheet-visible` for the overlays and for focusing.
- Every decision lives in pure helpers in `lib/mobile/`.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript strict, three 0.187 + @react-three/fiber 9.8, Vitest under `TZ=UTC`.

**Spec:** docs/superpowers/specs/2026-12-18-mobile-redesign-design.md

## Global Constraints
- **Desktop unchanged.** Any viewport that doesn't match `PHONE_QUERY` looks and behaves exactly as before: popup, hover, Key, Reset view, edge pointers, top bar.
- `PHONE_QUERY = '(max-width: 700px), (max-height: 500px) and (pointer: coarse)'`.
- **Existing look only.** Colours come only from the existing CSS variables, `THEME` and `STATUS_COLORS`. The font stays the system-ui stack. No new dependencies.
- **Touch targets** on the phone layout are at least 44×44 px.
- **The sheet moves only by native scrolling** with CSS scroll snap. No touchmove/pointermove handlers or drag physics for the sheet.
- **OSM attribution** stays visible on the map in the peek and half sheet states.
- **`prefers-reduced-motion`:** programmatic sheet moves use instant scrolling (`behavior: 'auto'`), and nothing adds animation.
- **Code standards:**
  - TypeScript strict; no `any` in `lib/`; tests pristine under `TZ=UTC`.
  - Per-frame DOM writes happen only on change; no per-frame React state.
  - Scroll listeners are passive, rAF-throttled, and write only on change.
- **Phone copy:** sentence case, plain words, no all-caps labels, no "·" separators in new copy.
- **Backend unchanged.**

## Review Focus
1. **Gestures stay separate.** A swipe that starts on the sheet never pans the map. A pan that starts on the visible map never moves the sheet. At half or peek, swiping up on the list raises the sheet before the list scrolls. At full, the list scrolls.
2. **Chosen places land in view.** Every way of choosing a place (list row, pill, building, edge pointer, Try instead) puts the building in the middle of the visible map above the sheet, never behind it. This holds from every sheet state, with or without reduced motion.
3. **Back works like a phone.** Android/browser Back closes an open place without leaving the site. Back from the list leaves normally. There are no duplicate history entries and no loops.
4. **Search stays visible.** Focusing search raises the sheet to full, so results stay visible above the on-screen keyboard.
5. **Breakpoint crossings stay sane.** After rotating or resizing across the phone breakpoint, an open place stays open in the other layout. Nothing gets stuck: not the sheet, the popup, a history entry, or the overlays.

---

### Task 1: Phone layout switch and the swipe-up sheet

**Files:**
- Create: `lib/mobile/layout.ts`, `lib/mobile/usePhoneLayout.ts`, `components/mobile/PhoneSheet.tsx`
- Modify: `components/MapApp.tsx`, `app/globals.css`
- Test: `tests/lib/mobile/layout.test.ts`

**Interfaces:**
- Consumes:
  - `usePopupState` (pinned id = the chosen place);
  - `CampusHandle.focusBuilding(id, { screenY })` and `resetView()`;
  - `CampusCanvas` `onSelect(id | null, touch)`, `onGoTo(id, touch)` and `onHover(id | null)`.
- Produces, in `lib/mobile/layout.ts`:
  - `PHONE_QUERY: string`.
  - `PEEK_PX = 136`, `PEEK_MAX_RATIO = 0.4`, `HALF_RATIO = 0.55`.
  - `type SheetState = 'peek' | 'half' | 'full'`.
  - `interface SheetStops { peek: number; half: number; full: number }`: the card's visible height in px at each stop, for a scroller `height` px tall.
  - `sheetStops(height: number): SheetStops`:
    - `peek = min(PEEK_PX, round(height * PEEK_MAX_RATIO))`;
    - `half = max(peek, round(height * HALF_RATIO))`;
    - `full = height`.
  - `scrollTopFor(state: SheetState, stops: SheetStops): number` returns `stops[state] - stops.peek`.
  - `sheetStateAt(scrollTop: number, stops: SheetStops): SheetState` returns the stop whose visible height is nearest `stops.peek + scrollTop`. A tie goes to the lower stop.
  - `visibleFocusY(stageHeight: number, visibleMapHeight: number): number` returns `clamp((visibleMapHeight / 2) / stageHeight, 0.15, 0.5)`.
- Produces, in `lib/mobile/usePhoneLayout.ts`:
  - `usePhoneLayout(): boolean` uses `useSyncExternalStore` over `matchMedia(PHONE_QUERY)`. The server snapshot is `false`.
- Produces, in `components/mobile/PhoneSheet.tsx`:
  - The component takes props `{ header: ReactNode; children: ReactNode; onStateChange?(s: SheetState): void }`.
  - Its ref handle exposes `{ snapTo(state: SheetState): void; state(): SheetState; stops(): SheetStops }`.
  - It renders an outer scroller `.psheet` with `pointer-events: none`, `overflow-y: auto`, `scroll-snap-type: y mandatory` and `overscroll-behavior: contain`, inset below the top bar.
  - Inside the scroller:
    - a spacer;
    - three zero-height snap anchors at `scrollTopFor(peek|half|full)`;
    - a card `.psheet__card` with `pointer-events: auto`, height = the scroller height, a handle, the `header` slot, and a body `.psheet__body` holding `children`.
  - The body is `overflow-y: hidden` except at full, where it is `auto`. It switches through `data-sheet` on the scroller.
  - It writes `--sheet-visible: <px>` on the `.app` root and `data-sheet` on the scroller, only on change.
  - It starts at half. On resize it keeps its state and re-applies that state's scroll position.
  - `snapTo` uses smooth scrolling, or instant scrolling under reduced motion.

**`MapApp` on phones:**
- It renders the map plus `PhoneSheet`. The header is "Study spots" and the body is empty until Task 2.
- It never renders `BuildingPopup` or `Legend`.
- Reset view and the attribution sit at `bottom: calc(var(--sheet-visible) + 10px)` and are hidden at full.
- `onHover` is ignored.
- `onSelect(id)` and `onGoTo(id)`:
  - send `pin`;
  - call `snapTo('half')`;
  - call `focusBuilding(id, { screenY: visibleFocusY(stageH, stageH - stops.half) })`, where `stageH` is the map area's height.
- `onSelect(null)` sends `close`.

**Steps:**
- [ ] **Step 1: Write the failing tests** in `tests/lib/mobile/layout.test.ts`:
  - `sheetStops(800)` deep-equals `{ peek: 136, half: 440, full: 800 }`.
  - `sheetStops(300)` deep-equals `{ peek: 120, half: 165, full: 300 }`.
  - `scrollTopFor('half', sheetStops(800)) === 304` and `scrollTopFor('full', sheetStops(800)) === 664`.
  - For `stops = sheetStops(800)`: `sheetStateAt(0)` is `'peek'`, `sheetStateAt(304)` is `'half'`, `sheetStateAt(664)` is `'full'`. `sheetStateAt(152)` is `'peek'`: visible 288 is exactly between 136 and 440, and a tie goes to the lower stop. `sheetStateAt(153)` is `'half'`.
  - `visibleFocusY(615, 277)` is close to `0.2252` (4 digits).
  - `visibleFocusY(615, 100)` is `0.15`, and `visibleFocusY(615, 2000)` is `0.5`.
- [ ] **Step 2:** Run `npx cross-env TZ=UTC vitest run tests/lib/mobile/layout.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement `lib/mobile/layout.ts` and `usePhoneLayout`.
- [ ] **Step 4:** Run the tests again. Expected: PASS.
- [ ] **Step 5:** Implement `PhoneSheet`, the phone branch in `MapApp`, and the CSS.
- [ ] **Step 6: Verify.**
  - `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` are clean.
  - In the browser with CDP touch at 375×667:
    - the sheet starts at half;
    - a swipe up on the card goes to full, and a swipe down goes to peek;
    - a one-finger drag on the visible map pans the map, and the sheet doesn't move;
    - at full the body scrolls;
    - Reset view and the attribution ride above the sheet and hide at full;
    - tapping a building opens no popup.
  - At 1280×800 everything is unchanged: popup, Key, Reset view, pointers.
- [ ] **Step 7: Commit:** "Phone layout: the map on top and a swipe-up sheet below"

### Task 2: A ranked, searchable list of places

**Files:**
- Create: `lib/mobile/places.ts`, `components/mobile/PlaceList.tsx`
- Modify: `components/MapApp.tsx`, `components/Legend.tsx` (export `ORDER` as `LEGEND_ORDER`), `app/globals.css`
- Test: `tests/lib/mobile/places.test.ts`

**Interfaces:**
- Consumes:
  - `BuildingSummary` and `groupByBuilding` (`lib/map/buildings`);
  - `hoursLine` and `mainSpot` (`lib/map/panel`);
  - `viewedAt` (`lib/map/time`);
  - `statusColor` (`lib/map/theme`);
  - `PhoneSheet` and `snapTo` (Task 1).
- Produces, in `lib/mobile/places.ts`:
  - `rankPlaces(summaries: Iterable<BuildingSummary>): BuildingSummary[]`, ordered as follows:
    - places whose `best.percent` is a number come first, by percent descending (equal percents by name);
    - then places with a null percent that aren't Closed, by name;
    - then `best.label === 'Closed'`, by name.
  - `normalizeText(s: string): string`: lowercase, strip diacritics (NFD + remove combining marks), turn `&` into `and`, strip other punctuation, and collapse whitespace.
  - `matchesQuery(summary: BuildingSummary, query: string): boolean`:
    - true when the normalized query is empty;
    - otherwise every query word must be a prefix of some word in the normalized building name or in any `summary.views[i].spot.name`.
- Produces, in `components/mobile/PlaceList.tsx`:
  - The component takes `{ summaries: Map<string, BuildingSummary>; at: string | null; loading: boolean; error: string | null; onPick(id: string): void; onSearchFocus(): void }`.
  - It exports `PlaceListHeader` for the sheet's header slot and `PlaceList` for the body.

**UI (phones):**
- **Header:**
  - the title "Study spots";
  - a subtitle, "Seat chances right now" or "Seat chances for <weekday, Mon D, h:mm AM/PM>" (Toronto, en-US);
  - a search field: `type="search"`, placeholder "Search libraries and spots", 44 px tall. Focusing it calls `onSearchFocus`, and `MapApp` then calls `snapTo('full')`.
  - When live data is missing or out of date, a one-line warning appears under the subtitle with the error text.
- **Rows** are buttons, at least 56 px tall:
  - a status dot;
  - the name;
  - the hours line in muted text;
  - right-aligned, the percent in large tabular figures in the status colour, with the label in small text underneath. With no percent, show the label alone.
  - The row's `aria-label` is "<name>, <label>, <percent>%, <hours>", leaving out the percent when it is null.
  - Tapping a row calls `onPick(id)`. `MapApp` then picks the place exactly like `onSelect(id)`.
- **States:**
  - Loading, with no data yet: "Loading seat estimates".
  - No search matches: "No places match "<query>". Try a building name, like Weldon."
- **Footer:**
  - a disclosure button, "What the colours mean", listing `LEGEND_ORDER` with dots;
  - a "Data table" link to `/check`.

**Steps:**
- [ ] **Step 1: Write the failing tests** in `tests/lib/mobile/places.test.ts`. Build summaries with a small `summary(name, label, percent, spotNames?)` helper.
  - `rankPlaces` orders `[Closed A, 40% B, Unknown C, 90% D, 40% A2]` as `[D, A2, B, C, A]`. Equal 40% sorts by name.
  - `normalizeText('École  D.B. Weldon & Co')` is `'ecole db weldon and co'`.
  - `matchesQuery`:
    - `'weld'` matches "D.B. Weldon Library";
    - `'taylor lib'` matches "Allyn & Betty Taylor Library";
    - `'library weldon'` matches (word order is free);
    - `'eldon'` does not match (prefixes only);
    - `'mezz'` matches a building whose spot is named "Mezzanine";
    - `''` and `'  '` match everything.
- [ ] **Step 2:** Run `npx cross-env TZ=UTC vitest run tests/lib/mobile/places.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `lib/mobile/places.ts`.
- [ ] **Step 4:** Run the tests again. Expected: PASS.
- [ ] **Step 5:** Implement `PlaceList`, the header, the wiring in `MapApp`, and the CSS.
- [ ] **Step 6: Verify.**
  - Tests, typecheck, lint and build are clean.
  - In the browser with CDP touch at 375×667:
    - rows are ranked;
    - typing filters live;
    - focusing search raises the sheet to full;
    - tapping a row glides the map so the building sits centred in the visible map above the sheet, at half.
  - Desktop is unchanged.
- [ ] **Step 7: Commit:** "Phone sheet: a ranked, searchable list of study spots"

### Task 3: Place details in the sheet, and choosing places from the map

**Files:**
- Create: `components/place/PlaceSections.tsx`, `components/mobile/PlaceDetail.tsx`, `lib/mobile/history.ts`
- Modify:
  - `components/popup/BuildingPopup.tsx` (render `PlaceSections`; desktop markup identical);
  - `components/panel/TryInsteadSection.tsx` (optional `onPick`);
  - `components/MapApp.tsx`;
  - `app/globals.css`.
- Test: `tests/lib/mobile/history.test.ts`

**Interfaces:**
- **`PlaceSections({ summary, at, floorsOpen, onPick? })`** renders exactly the popup's section list: Floors when `multiFloor` (open when `floorsOpen`), Rooms, Best time, Why, Try instead, Spot info. `BuildingPopup` renders it with `floorsOpen={!coarse}` and no `onPick`.
- **`TryInsteadSection`** gets an optional `onPick?(buildingId: string)`.
  - When given, each recommendation row is a button that calls it with the recommended spot's building id, looked up from the spot catalogue.
  - Rows whose spot has no building on the map stay plain text.
  - Without `onPick`, the output is unchanged.
- **`PlaceDetail`** takes `{ buildingId: string; summary: BuildingSummary | undefined; at; loading; error; onBack(): void; onPick(id: string): void }`.
  - It exports `PlaceDetailHeader` for the sheet's header slot:
    - a back button, "All places", 44 px;
    - the name as an `h2` with `tabIndex={-1}`, focused when the place opens;
    - the status badge (label and percent, coloured like the popup badge);
    - "Estimate, confidence <level>";
    - the hours line.
  - `PlaceDetail` itself is the body: `PlaceSections` with `floorsOpen` set and `onPick` passed.
- **`lib/mobile/history.ts`:**
  - `historyAction(prevOpen: string | null, nextOpen: string | null, topIsOurs: boolean): 'push' | 'replace' | 'back' | 'none'`:
    - null to an id gives `'push'`;
    - an id to a different id gives `'replace'` when `topIsOurs`, else `'push'`;
    - an id to null gives `'back'` when `topIsOurs`, else `'none'`;
    - otherwise `'none'`.
  - `PLACE_STATE_KEY = 'lwPlace'`.

**Behaviour:**
- **The sheet on phones** shows `PlaceDetailHeader` + `PlaceDetail` when `popup.mode === 'pinned'`, and the list otherwise.
- **Choosing from the map** works on phones by pill tap, building tap or edge-pointer tap: `pin`, then `snapTo('half')`, then focus (same as Task 1).
- **Closing:** an empty-map tap, the back button and Esc all close.
- **History:**
  - Pushing and replacing (state `{ lwPlace: id }`) happen only on phones.
  - A `popstate` without `lwPlace` closes any open place, on either layout.
  - A `popstate` with `lwPlace` (forward) pins that id.
  - Closing through the UI on either layout calls `history.back()` when the top entry is ours, and lets `popstate` do the close.
- **Focus:** when a place opens, focus moves to its name. Going back returns focus to that place's row if it is rendered, else to the search field.
- **Desktop:** `BuildingPopup` must render the same DOM as before: same sections, classes and order.

**Steps:**
- [ ] **Step 1: Write the failing tests** in `tests/lib/mobile/history.test.ts`, covering the eight `historyAction` cases:
  - `(null,'a',false)` → `'push'` and `(null,'a',true)` → `'push'`;
  - `('a','b',true)` → `'replace'` and `('a','b',false)` → `'push'`;
  - `('a',null,true)` → `'back'` and `('a',null,false)` → `'none'`;
  - `('a','a',true)` → `'none'` and `(null,null,false)` → `'none'`.
- [ ] **Step 2:** Run `npx cross-env TZ=UTC vitest run tests/lib/mobile/history.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `lib/mobile/history.ts`.
- [ ] **Step 4:** Run the tests again. Expected: PASS.
- [ ] **Step 5:** Implement `PlaceSections` and switch the popup to it, then `PlaceDetail`, Try-instead picking, the selection paths, history and focus.
- [ ] **Step 6: Verify.**
  - Tests, typecheck, lint and build are clean.
  - In the browser with CDP touch at 375×667:
    - tapping a building shows its details at half, with the building centred above the sheet;
    - "All places" goes back to the list;
    - a pill tap and an edge-pointer tap open details;
    - a Try-instead row opens that place;
    - an empty-map tap closes;
    - `page.goBack()` closes the details and stays on `/`.
    - With a place open, resizing to 1280×800 shows it as the pinned popup, and resizing back to 375×667 shows it in the sheet again.
  - At 1280×800: the popup's sections, classes and order are unchanged (compare against before), and hover, pin and close work.
- [ ] **Step 7: Commit:** "Phone sheet: place details, and choosing places from the map"

### Task 4: Phone top bar and time picker

**Files:**
- Create: `lib/mobile/time.ts`, `components/mobile/TimeChip.tsx`
- Modify: `components/TopBar.tsx`, `components/MapApp.tsx`, `app/globals.css`
- Test: `tests/lib/mobile/time.test.ts`

**Interfaces:**
- Consumes: `atBounds(now)` (`lib/map/time`). `at` strings are Toronto wall time, `YYYY-MM-DDTHH:mm`.
- Produces, in `lib/mobile/time.ts`:
  - `timePresets(now: Date): { label: string; at: string }[]` returns, in order:
    - "In 1 hour": now + 60 min, rounded to the nearest 5 minutes, in Toronto;
    - "In 3 hours": now + 180 min, same rounding;
    - "Tomorrow 10 AM": the next Toronto date at 10:00.
    - Any preset outside `atBounds(now)` is dropped.
  - `timeChipLabel(at: string | null): string` returns `'Now'` for null, else `'<Ddd> <h:mm AM/PM>'`, e.g. `'Thu 3:00 PM'`.
- **Phone top bar:**
  - the wordmark;
  - a time chip button (`aria-expanded`, `aria-controls`) showing `timeChipLabel(at)`.
- **The chip's panel** sits under the top bar, above the sheet. It has:
  - the heading "Show seats for";
  - a "Now" button and the preset buttons (44 px; the current one marked);
  - a native `datetime-local` field labelled "Pick a date and time", with `min`/`max` from `atBounds`.
  - Choosing Now or a preset applies it and closes the panel. A field change applies it. Esc or a tap outside closes the panel.
- **Desktop top bar unchanged.** The phone top bar has no warning text and no Data link: Task 2 moved those into the sheet.

**Steps:**
- [ ] **Step 1: Write the failing tests** in `tests/lib/mobile/time.test.ts`, with `now = new Date('2026-12-18T20:07:00Z')` (15:07 in Toronto):
  - `timePresets(now)` deep-equals:
    ```
    [
      { label: 'In 1 hour', at: '2026-12-18T16:05' },
      { label: 'In 3 hours', at: '2026-12-18T18:05' },
      { label: 'Tomorrow 10 AM', at: '2026-12-19T10:00' },
    ]
    ```
  - Near the end of the bounds, presets past `max` are dropped. Use a `now` for which `atBounds(now).max` excludes "Tomorrow 10 AM", or assert against `atBounds` directly.
  - `timeChipLabel(null)` is `'Now'`, and `timeChipLabel('2026-12-18T15:00')` is `'Fri 3:00 PM'`. 18 December 2026 is a Friday.
- [ ] **Step 2:** Run `npx cross-env TZ=UTC vitest run tests/lib/mobile/time.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `lib/mobile/time.ts`.
- [ ] **Step 4:** Run the tests again. Expected: PASS.
- [ ] **Step 5:** Implement the phone top bar, `TimeChip` and the panel.
- [ ] **Step 6: Verify.**
  - Tests, typecheck, lint and build are clean.
  - At 375×667:
    - the chip opens the panel;
    - a preset changes the time, and the subtitle, list and map update;
    - "Now" returns to now;
    - the native field works;
    - Esc and an outside tap close the panel.
  - Desktop top bar unchanged.
- [ ] **Step 7: Commit:** "Phone top bar: a time chip with quick picks"

### Task 5: A lighter, calmer map on phones

**Files:**
- Create: `lib/mobile/render.ts`
- Modify:
  - `components/map/CampusCanvas.tsx` (new `phone` prop);
  - `components/map/SpotMarker.tsx`;
  - `components/map/EdgePointers.tsx`;
  - `components/MapApp.tsx`;
  - `app/globals.css`.
- Test: `tests/lib/mobile/render.test.ts`, plus `tests/lib/map/edges.test.ts` if the seen test's inputs change.

**Interfaces:**
- **`renderBudget(phone: boolean): { dpr: [number, number]; shadowMapSize: number }`** returns:
  - on phones, `{ dpr: [1, 1.5], shadowMapSize: 2048 }`;
  - otherwise, `{ dpr: [1, 2], shadowMapSize: 4096 }`.
- **`CampusCanvas phone`** applies `renderBudget(phone)`. It applies it at mount and again when `phone` changes, disposing the old shadow map so it re-allocates.
- **Compact pills on phones:**
  - a pill shows its dot and percent;
  - the open building's pill also shows its name;
  - every pill keeps a hit area of at least 44×44 px (e.g. a transparent `::before`) without changing its visible size.
- **Edge pointers on phones:**
  - their view and the seen test use the visible map area, from the stage top down to the sheet's top (`--sheet-visible`), so buildings hidden behind the sheet get pointers along its top edge;
  - the layer is hidden at full.

**Steps:**
- [ ] **Step 1: Write the failing tests** in `tests/lib/mobile/render.test.ts`: `renderBudget(true)` and `renderBudget(false)` deep-equal the values above.
- [ ] **Step 2:** Run `npx cross-env TZ=UTC vitest run tests/lib/mobile/render.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `lib/mobile/render.ts`.
- [ ] **Step 4:** Run the tests again. Expected: PASS.
- [ ] **Step 5:** Implement the `phone` prop, compact pills, and edge pointers bounded by the visible area.
- [ ] **Step 6: Verify.**
  - Tests, typecheck, lint and build are clean.
  - At 375×667:
    - pills are compact, and the open building shows its name;
    - `elementFromPoint` hits a pill anywhere in its 44×44 box;
    - pointers sit above the sheet and point at buildings hidden behind it;
    - `gl.getPixelRatio() <= 1.5`, and the shadow map is 2048.
  - At 1280×800 everything is unchanged: pixel ratio up to 2, a 4096 shadow map, full pills, the same pointer layout.
- [ ] **Step 7: Commit:** "Phone map: compact labels, pointers above the sheet, lighter rendering"

## Not in this plan
Desktop changes, geolocation, favourites, offline mode, backend changes.
