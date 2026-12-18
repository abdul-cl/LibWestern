# LibWestern — Campus map v2 (interaction + mobile redesign)

Date: 2026-12-18 · Builds on branch `feat/map-polish` (final-review fixes, not yet pushed). Owner works "build it and I'll see"; iterate after.

## Owner feedback (binding)
- Fix the parked issue: for a picked time earlier today, study rooms read "Booked" (guess shown as fact).
- Zoom and movement feel finicky: pinch/zoom sometimes zooms the *browser* instead of the map, which pushes the colour key (bottom-left) and the panel (right) out of view. On phones it's worse: gestures don't move the way you expect, zoom is broken, the layout feels broken. Redesign mobile; keep the map.
- Replace the right-hand panel (and the phone bottom sheet) with a **popup that appears from where the building is on the map**. This also fixes the panel switching when you pass over another building on the way to it.
- New feature: when a study building is out of view, show a **small pointer at the edge of the screen** in its direction.

## My calls (owner can override)
- **Popup model (desktop):** hovering a study building opens a *preview* popup anchored just above the building after a short hover-intent delay (120 ms). It stays while the pointer is on the building or the popup, and closes 250 ms after the pointer leaves both. Clicking pins it (close button, Esc, or a click on empty map closes). While a popup is open, another building only takes over after the pointer rests on it for 300 ms, so passing over buildings on the way to the popup never switches it.
- **Popup model (phones/touch):** tap a building → the camera glides so the building sits in the lower part of the screen and the popup opens above it; tap empty map or × to close; tap another building to switch. Same content, compact, scrollable.
- **Popup content:** the existing sections (header with hours/status/confidence; Floors; Study rooms; Best time; Why we think this; Try instead; Spot info), as dropdowns inside a scrollable card. Desktop opens Floors by default; phones open nothing by default.
- **Popup placement:** prefer above the anchor with a tail pointing at it; flip below when there isn't room; always fully on screen (clamped); if the building moves off-screen while pinned, the popup stays clamped at the edge without a tail.
- **Gestures:** pinch and Ctrl/⌘+wheel never zoom the page; they zoom the map toward the fingers/cursor. One finger pans; two fingers pinch-zoom and pan; on phones rotation/tilt via gestures is off (no accidental tilting). Desktop: drag pans, right-drag rotates, wheel zooms toward the cursor. Pills and edge pointers never block gestures (you can start a pan or pinch on them).
- **Layout:** full-height app using dynamic viewport units and safe-area insets; no page scroll, bounce or pull-to-refresh; a "Reset view" button; the colour key collapses into a small "Key" button on phones.
- **Edge pointers:** a small chip at the screen edge (inside the safe area, clear of the top bar and key) pointing toward each off-screen study building, tinted by its status, with a short name; pointers that would overlap merge into one chip with a count. Tapping a pointer glides the camera to that building and pins its popup (for a merged chip: the nearest building in it).
- **Non-goals:** search, filters, routes, indoor room positions.
