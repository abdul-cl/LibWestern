# Mobile redesign — design note (2026-12-18)

## Owner's request (binding)
> "redesign the mobile ui so its more friendly. it can be something completely different but ofc its got to match the colour scheme and vibe as to the normal pc website. do what u will its upto u but it need to be more mobile friendly cuz the way it is rn makes it super hard to navigate and very finicky."

Earlier owner calls that still bind:
- "i still want the map".
- Colours "softer but still dark… beige/brown".
- The map must be "an actual map of western".
- Edge pointers to off-screen places are an owner-requested feature.
- "just build it and ill see": no mockups.

The owner handed the design to me, so every design call below is mine. The owner reviews by looking at it.

## Why the phone UI fails today
- **Finding a place means hunting on a 3D map.** About 30 labels overlap, get cut off at the edges, and are small tap targets.
- **The anchored popup covers most of a phone screen.** It moves with the map and needs precise taps to open, read and close.
- **The top bar is cramped.** It fits Now, a date-time field and Data into 375 px.
- **The scene runs at desktop quality on phones.** With up to 2× pixel ratio and 4096² shadows, slower phones stutter, which makes every touch feel finicky.

## The design: phones only, desktop unchanged
The phone layout applies when the viewport matches `(max-width: 700px), (max-height: 500px) and (pointer: coarse)`. The second clause catches landscape phones. Every other viewport keeps today's desktop layout exactly.

```
┌──────────────────────────────┐
│ LibWestern          [Now ▾] │  top bar, 52 px
├──────────────────────────────┤
│                              │
│   3D map (dot + % labels)    │  visible map area
│                         [⌖] │  Reset view rides above the sheet
│ © OpenStreetMap contributors │
╞══════════════════════════════╡  sheet top (swipe up/down)
│            ────              │  handle
│ Study spots                  │
│ Seat chances right now       │
│ [ Search libraries and spots]│
│ ● Weldon Library        94% │
│   Open until 11:00 PM  Lots… │
│ ● Taylor Library        71% │
│ …                            │
└──────────────────────────────┘
```

### The sheet
- The sheet is a native scroll container with CSS scroll-snap stops: peek, half and full. It starts at half.
- Momentum and accessibility come from the browser, and there is no drag code to get wrong.
- The scroller lets touches through to the map above the card (`pointer-events: none`). The card takes them (`pointer-events: auto`).
- The card's body scrolls only at full. At half or peek, a swipe on the list moves the sheet first, the way map apps behave.
- The sheet's visible height is published as `--sheet-visible`. Overlays and the edge pointers use it to stay in the visible map area. Selecting a place uses it to land the building in the middle of the visible map.

### The list
- A ranked list of study buildings: open places by seat chance (highest first), unknown ones after, closed ones last.
- **Each row is a big button:**
  - a status dot;
  - the name;
  - an hours line in muted text;
  - on the right, the percent in large tabular figures in the status colour, with the label underneath.
- **The rows are the memorable element.** The percent is the one bold thing on the phone layout. Everything else stays quiet.
- **Search sits at the top of the sheet.** It matches building names and the names of spots inside them, ignoring case and accents. Focusing search raises the sheet to full, so results stay above the on-screen keyboard.
- **The footer** holds "What the colours mean" (the key) and a link to the data table.

### Place details
- Choosing a place puts its details in the sheet, which goes to half. The map glides so the building sits in the middle of the visible map. You can choose from a list row, a map pill, the building itself, an edge pointer, or a "Try instead" suggestion.
- **The details header has:**
  - a back button, "All places";
  - the name;
  - the status badge (label and percent);
  - "Estimate, confidence …";
  - the hours.
- The body reuses the popup's sections, with Floors open. Try-instead suggestions become buttons that open that place.
- Back, an empty-map tap, Esc, or Android/browser Back returns to the list. Opening a place pushes one history entry, so the phone's Back button closes it instead of leaving the site.
- When details open, focus moves to the place's name. Going back returns focus to its row.

### Top bar and time
- The top bar holds the wordmark and a time chip: "Now", or a time like "Fri 3:00 PM".
- **The chip opens a small panel:**
  - Now;
  - three quick picks: In 1 hour, In 3 hours, Tomorrow 10 AM;
  - the native date-and-time field, limited to the usual bounds.
- The live-data warning moves into the sheet. The Data table link moves to the sheet's footer.

### The map on phones
- **Same 3D map, same gestures** as the fixes branch: one-finger pan, pinch toward the fingers, no rotation.
- **Labels go compact:** a dot and percent. The chosen building's label also shows its name. Every label keeps a hit area of at least 44×44 px.
- **No anchored popup and no Key chip** on phones.
- **Overlays above the sheet:** Reset view and the attribution sit just above the sheet, and they hide at full.
- **Edge pointers** use the visible map area, so buildings hidden behind the sheet get pointers along its top edge. They hide at full.
- **Lighter rendering:** a 1.5× pixel ratio cap and 2048² shadows on phones.

### Selection model
- Phones reuse the popup state machine: the chosen place is its pinned id. Hover input is ignored on phones.
- Rotating or resizing across the breakpoint keeps a pinned place open in the other layout. Desktop shows it as the anchored popup; phones show it in the sheet.

### Copy and craft
- Sentence case and plain words. No all-caps labels and no "·" separators in new copy.
- Colours only from the existing tokens (`--bg`, `--panel`, `--border`, `--text`, `--muted`, `--accent`, the status colours), and the existing system-ui font stack.
- Visible keyboard focus. Reduced motion means instant (not smooth) programmatic scrolling.

## Approaches considered

### Layout
1. **Map on top with a swipe-up sheet holding a list and details** (picked). The map stays visible, which the owner wants, and the list makes navigation easy. Details get real room, and the pattern is familiar from map apps.
2. **List and Map tabs.** This is the simplest, but the map is hidden while browsing, which splits "what" from "where".
3. **Keep the anchored popup and enlarge the targets.** This doesn't fix navigation, and the popup still fights the map for space.

### Sheet mechanics
1. **Native scrolling with CSS scroll snap** (picked). It has native momentum, needs no gesture code, and works with screen readers.
2. **JavaScript drag physics.** It gives more control, but it is more code to get right on every phone. Getting that wrong is exactly the finickiness the owner is complaining about.

## Non-goals
Desktop changes, geolocation or "near me", favourites, offline mode, and backend changes.
