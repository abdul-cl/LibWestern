import type { Building } from '@/lib/types';

// Coordinate sources:
//  - Libraries: given by the project owner / Western Libraries hours feed (lat/long of each location).
//  - "OSM": OpenStreetMap Nominatim lookup on 2026-12-16 (building centroid).
//  - "approx": hand-placed from campus layout; accurate to roughly 100 m. Replace with Western's campus map values when convenient.
// Hours: libraries use the LibCal hours feed (lid). Others use data/hours.ts static schedules
// ('default-academic' is itself approximate).

const academic = { source: 'static', scheduleId: 'default-academic' } as const;

export const BUILDINGS: readonly Building[] = [
  // ---- Western Libraries ----
  { id: 'weldon', name: 'D.B. Weldon Library', coords: { lat: 43.007832, lng: -81.275514 }, hours: { source: 'libcal', lid: 3003 }, isLibrary: true, spacesLid: 1349 },
  { id: 'taylor', name: 'Allyn & Betty Taylor Library', coords: { lat: 43.011119, lng: -81.273465 }, hours: { source: 'libcal', lid: 3000 }, isLibrary: true, spacesLid: 1348 },
  { id: 'business', name: 'C.B. "Bud" Johnston Library (Business)', coords: { lat: 43.003991, lng: -81.278522 }, hours: { source: 'libcal', lid: 2995 }, isLibrary: true, spacesLid: 1347 },
  { id: 'law', name: 'John and Dotsa Bitove Family Law Library', coords: { lat: 43.006335, lng: -81.276403 }, hours: { source: 'libcal', lid: 2997 }, isLibrary: true },
  { id: 'music', name: 'Music Library (Talbot College)', coords: { lat: 43.007086, lng: -81.270719 }, hours: { source: 'libcal', lid: 2998 }, isLibrary: true },
  { id: 'education', name: 'Education Library (Althouse)', coords: { lat: 42.999922, lng: -81.27796 }, hours: { source: 'libcal', lid: 2996 }, isLibrary: true },
  { id: 'archives', name: 'Archives and Research Collections Centre', coords: { lat: 43.007318, lng: -81.275629 }, hours: { source: 'libcal', lid: 2994 }, isLibrary: true },

  // ---- Affiliate colleges ----
  { id: 'huron', name: 'Huron University College Library', coords: { lat: 43.0087105, lng: -81.2786155 }, hours: academic, isLibrary: true }, // OSM
  { id: 'kings', name: "King's University College (Cardinal Carter Library)", coords: { lat: 43.011808, lng: -81.257894 }, hours: { source: 'static', scheduleId: 'kings-library' }, isLibrary: true }, // OSM (266 Epworth Ave)
  { id: 'brescia', name: 'Brescia University College (Beryl Ivey Library)', coords: { lat: 43.0036024, lng: -81.2829929 }, hours: academic, isLibrary: true }, // OSM

  // ---- Non-library campus buildings ----
  { id: 'ucc', name: 'University Community Centre (UCC)', coords: { lat: 43.0095, lng: -81.2747 }, hours: { source: 'static', scheduleId: 'ucc' }, isLibrary: false }, // approx
  { id: 'ssc', name: 'Social Science Centre', coords: { lat: 43.0090, lng: -81.2766 }, hours: academic, isLibrary: false }, // approx
  { id: 'wirb', name: 'Western Interdisciplinary Research Building (WIRB)', coords: { lat: 43.0118166, lng: -81.2709781 }, hours: academic, isLibrary: false }, // OSM
  { id: 'pab', name: 'Physics & Astronomy Building', coords: { lat: 43.0087, lng: -81.2723 }, hours: academic, isLibrary: false }, // approx
  { id: 'spencer', name: 'Spencer Engineering Building', coords: { lat: 43.0051924, lng: -81.2760884 }, hours: academic, isLibrary: false }, // OSM
  { id: 'thompson', name: 'Thompson Engineering Building', coords: { lat: 43.0054, lng: -81.2748 }, hours: academic, isLibrary: false }, // approx
  { id: 'ivey', name: 'Richard Ivey Building', coords: { lat: 43.0044245, lng: -81.278588 }, hours: academic, isLibrary: false }, // OSM
  { id: 'sei', name: 'Ronald D. Schmeichel Building for Entrepreneurship and Innovation', coords: { lat: 43.0058, lng: -81.2790 }, hours: academic, isLibrary: false }, // approx
  { id: 'rec-centre', name: 'Western Student Recreation Centre', coords: { lat: 43.0031349, lng: -81.274268 }, hours: academic, isLibrary: false }, // OSM
  { id: 'somerville', name: 'Somerville House', coords: { lat: 43.0076917, lng: -81.2742818 }, hours: academic, isLibrary: false }, // OSM
  { id: 'fims-nursing', name: 'FIMS & Nursing Building', coords: { lat: 43.0099, lng: -81.2762 }, hours: academic, isLibrary: false }, // approx
  { id: 'nsc', name: 'Natural Sciences Centre', coords: { lat: 43.0107, lng: -81.2738 }, hours: academic, isLibrary: false }, // approx (beside Taylor Library)
  { id: 'middlesex', name: 'Middlesex College', coords: { lat: 43.0093783, lng: -81.2701132 }, hours: academic, isLibrary: false }, // OSM
];
