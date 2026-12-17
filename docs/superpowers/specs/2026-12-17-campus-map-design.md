# LibWestern — Campus map (frontend phase 1)

Date: 2026-12-17 · Status: owner said "just build it and I'll see" — iterate after the first version.

## Intent
Replace the plain check page as the home screen with a real 3D map of Western University's campus. Students glance at it to see where they can study: buildings with study spots light up, hovering one shows a panel with everything we know, and multi-floor libraries split into floor slabs coloured by seat chance. It builds on the existing JSON API (`/api/spots`, `/api/spots/[id]`, `/api/rooms`, `/api/recommend`); the backend does not change.

## Decided by the owner
- A variation of mockup A (stylized 3D model), but an **actual map of Western**: real building outlines, roads, river, green space — the whole campus drawn.
- **Only buildings that have study spots are interactive**; everything else is scenery.
- **The panel shows up when you hover a spot building** (not on click) and holds more than the %: dropdown sections with different information.
- **Floor layers only for buildings with several floors.**
- **Softer but still dark colour scheme, beige/brown** (not purple/black).
- No more mockups: build, then iterate. Doesn't have to be perfect. Built with subagents.

## My calls (owner can override)
- **Stack:** three.js via React Three Fiber + drei inside the existing Next.js app. Campus geometry comes from OpenStreetMap, fetched once by a script and committed as a static `public/campus.json` (no map tiles, no API keys, no runtime dependency on OSM servers). OSM attribution shown on the map (ODbL).
- **Palette (warm dark):** espresso background `#12100d`, ground `#1a1612`, campus ground `#1f1a15`, roads `#2e271f`, paths `#262019`, grass `#1e261b`, water `#172227`, buildings `#2b241d` (edges `#3d342a`), off-campus context buildings `#1d1813`, spot buildings sand `#cbb49a` (hover `#e8c9a0`), accent caramel `#d4a373`, text `#efe6d8`, muted `#a89a86`, panel `#1b1713`, borders `#3a3128`. Seat-chance colours softened to match: Lots of space sage `#9cbf8e`, Filling up honey `#e0b25c`, Tight terracotta `#d9895b`, Very unlikely brick `#c4625a`, Closed taupe `#6b6157`, Unknown `#8a8072`.
- **Hover panel is sticky:** it opens on hover and stays on the last hovered building until another spot building is hovered, Esc, the close button, or a click on empty map — so its dropdowns can actually be used. On touch screens, tap = hover and the panel is a bottom sheet.
- **Panel sections (dropdowns):** Floors (multi-floor only), Study rooms (live, with booking links), Best time today (forecast sparkline), Why we think this (reasons + confidence + "estimate" note), Try instead (nearby alternatives), Spot info (tips, noise, amenities, hidden-gem badge).
- **Always-on markers:** a small pill above each spot building with its name and best seat chance.
- **Top bar (minimal):** brand, a time control ("Now" or pick a time → `?at=`), the colour legend, and a link to the data table, which moves to `/check`.
- **Non-goals for this phase:** search, filters, "find me a spot", routes, indoor room positions, full accessibility audit.
