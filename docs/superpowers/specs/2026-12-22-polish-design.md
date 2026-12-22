# Polish pass: design direction (2026-12-22)

## Owner's request (binding)
> "fix the deferred things… when i open it in the browser. the browser like loge next to the name like on the tab shows N… can we cahnge that to the logo. u can be creative… it like gotgta fit the color theme/western/library look… when wwe load up the page. idw it to immediately shwo everything. uhh i want like a intro but v subtle… like v fasgt ease into it maybe… refine everything and make it less AI looking sloppy yk less vobe coded look."

Still binding from earlier:
- The warm dark brown/beige palette (the owner loves it).
- The 3D map is an actual map of Western.
- Popups anchored to buildings on desktop; a swipe-up sheet on phones.
- Edge pointers.

The owner hands design calls to me and reviews by looking. After this comes a security pass, which is out of scope here.

## What makes it look generic today (the critique)
- **Default type.** The system font has no voice, in the hero, labels and panels alike.
- **One shape for everything.** Labels, badges, chips and buttons are all bordered pills.
- **Template chrome.** ALL-CAPS section headers, "Lots of space · 100%", "Estimate · confidence medium", and a wordmark with one word in another colour.
- **Official names nobody says, cut off.** "C.B. "Bud" Johnston…", "John and Dotsa Bitove…". Students say Weldon, Taylor, Ivey, Law.
- **A raw browser date field** reading `yyyy-mm-dd --:-- --` in the header.
- **The data page is a debug page.** "Plain table to eyeball the estimates", raw values like `library-floor`, unstyled grid lines.
- **Labels overlap** in the busy part of campus.

What's already distinctive, and stays the hero: the dark 3D campus with floor-by-floor status slabs.

## Design system

### Colour
The palette is unchanged. Use only the existing tokens in `app/styles/tokens.css`:
- Backgrounds: `--bg #12100d`, `--panel #1b1713`, `--border #3a3128`.
- Text: `--text #efe6d8`, `--muted #a89a86`.
- Accent: `--accent #d4a373` (reserved for focus, selection and the brand ribbon).
- The status colours.

New shades must be `color-mix` of these.

### Type: one family, used by width
- **Archivo** (variable: weight 100–900, width 62–125), via `next/font/google` as `--font-archivo`. It is named for archives, was drawn for headlines and signage, and its condensed widths are how printed maps set place names. That gives the interface one voice with a reason behind it.
- **Roles:**
  - Body: 15/1.45, weight 420.
  - Place names: 20–22, weight 640.
  - Section titles: 14, weight 600, sentence case.
  - Map labels: 12.5, `font-stretch: 82%`, weight 600.
  - Small text: 12.5–13.
  - Percent figures: weight 640, `font-stretch: 90%`, `tabular-nums`.
- **Scale:** 12.5 / 13 / 14 / 15 / 18 / 22 / 28.

### Shape: radius says what a thing is
| Thing | Radius |
|---|---|
| Map labels and edge pointers (plates) | 4px |
| Buttons, fields, the time chip | 7px |
| Popups, panels, the key | 10px |
| Phone sheet (top corners) | 16px |
| Status dots, Reset view | round |

- No other pills.
- Borders: 1px `--border` on floating panels only. Map labels have no border; the chosen one gets a 1px accent outline.
- One shadow per floating layer, warm and dark, never grey.

### Signature element
The seat chance as a large tabular figure in its status colour, with the plain-word status beside it. It appears in the popup header, the phone list and the details header. Nothing else competes with it.

### Names people use
- Each building gets an optional `shortName` (at most 18 characters), for example Weldon, Taylor, Ivey Library, Law Library, Music Library, Thompson Eng, Natural Sciences.
- `displayName(building)` returns `shortName ?? name`.
- Map labels, edge pointers and list rows use the short name. The popup title, details title and All spots page show the full official name.
- Names must be ones Western itself or students actually use. If unsure, keep the official name.

### Words
- Sentence case, plain words. No ALL CAPS, no "·", no "word: fragment" dashes. Never truncate mid-word when a short name exists.
- Confidence reads as: low → "Rough estimate", medium → "Fair estimate", high → "Good estimate" (`confidenceText()`).
- Section titles: Floors; Study rooms; Best time today; What this is based on; Try instead; Good to know.
- The data page is "All spots" in links and "Every study spot" as its title. No developer notes, no raw enum values ("Floor", "Study room", "Open space").

### Motion
Only two kinds:
1. **The opening**, one orchestrated moment (see the intro spec).
2. **Motion that answers an action**: opening, expanding, the camera glide, the sheet.

No hover lifts, no per-item fade-ins.

## Intro spec ("very subtle, very fast")
Total under 1 second, and never blocks input.
- **First paint** is the real shell, server-rendered: the top bar with the mark and wordmark, and the map area in `--bg`. No blank page, no "Loading…" text unless loading passes 1.2 s. Then a small quiet line appears.
- **When the scene's first frame is ready:**
  - the map fades from 0 to 1 over ~420 ms, while the camera eases from 6% farther back into the opening view over ~900 ms (ease-out cubic);
  - map labels, the key and the edge pointers fade in together (one group, ~260 ms) starting ~380 ms in;
  - on phones the sheet rises 14px and fades in over ~280 ms as soon as it mounts.
- Any press, wheel or key cancels the camera ease and shows everything at once.
- **Reduced motion:** a single 160 ms opacity fade, no camera move.
- It runs once per page load. Returning from the All spots page or the back/forward cache does not replay it.

## Brand mark
- **Idea:** two open books side by side, their pages drawing a W, with a thin ribbon bookmark in the accent down the middle. It is original: do not use or echo Western's crest, tower logo or purple.
- **Must read at 16px.** At small sizes, drop page lines and keep the W silhouette and ribbon.
- **Colours:** beige pages (`#efe6d8`, or `#cbb49a` where contrast allows) on a `#1b1713` rounded-square tile. The ribbon is `#d4a373`.
- **Deliverables:** SVG favicon, `favicon.ico` (16/32/48), apple-touch icon (180), manifest icons (192/512), an Open Graph image, and an inline `Mark` component beside a one-colour wordmark in the top bar.

## Layout refinements
- **Desktop top bar:** mark and wordmark on the left. On the right, the time chip (the phone chip's panel, with quick picks and the date field inside) and the "All spots" link. The raw date field goes.
- **Popup header:** full name, hours line, then the figure and status on one line, and the confidence phrase in muted text.
- **Map labels:** plates at `font-stretch 82%`, status dot, short name, percent. When labels collide, the less important ones collapse to a dot (order: open, hovered, then higher chance, then larger building). No label is ever half hidden behind another.
- **All spots page:**
  - the same top bar and time chip;
  - the title "Every study spot", with one line explaining what the numbers mean;
  - a section per building with a floors table and a collapsed "Study rooms" table; the best chance is shown on the section line;
  - left-aligned, tabular figures, quiet row rules;
  - a footer line: "LibWestern is a student project and isn't affiliated with Western University."

## Quality floor
Keyboard focus is visible everywhere, targets are at least 44px on touch, and reduced motion is respected. Contrast is at least 4.5:1 for text. No layout shift after the first paint.

## Non-goals
Security hardening (next), new features beyond this list, and palette changes.
