import type { Building } from '@/lib/types';

// Coordinate sources:
//  - Libraries: given by the project owner / Western Libraries hours feed (lat/long of each location).
//  - "OSM": OpenStreetMap Nominatim lookup on 2026-12-16 (building centroid).
//  - "approx": hand-placed from campus layout; accurate to roughly 100 m. Replace with Western's campus map values when convenient.
// shortName: what Western or its students call the building, checked 2026-12-22. Sources per entry:
//  "Libraries": Western Libraries pages and the location names in its hours feed (lib.uwo.ca).
//  "Directory": Western's building list (uwo.ca/about/visit/buildings.html).
//  "Thrive": uwo.ca/se/thrive blog. "Ivey blog": ivey.uwo.ca/hba/blog. "Campus usage": everyday student
//  shortening of the Directory name, with no single page to cite.
// Hours: libraries use the LibCal hours feed (lid). Others use data/hours.ts static schedules
// ('default-academic' is itself approximate).

const academic = { source: 'static', scheduleId: 'default-academic' } as const;

export const BUILDINGS: readonly Building[] = [
  // ---- Western Libraries ----
  // shortName: Libraries
  { id: 'weldon', name: 'D.B. Weldon Library', shortName: 'Weldon', coords: { lat: 43.007832, lng: -81.275514 }, hours: { source: 'libcal', lid: 3003 }, isLibrary: true, spacesLid: 1349 },
  // shortName: Libraries
  { id: 'taylor', name: 'Allyn & Betty Taylor Library', shortName: 'Taylor', coords: { lat: 43.011119, lng: -81.273465 }, hours: { source: 'libcal', lid: 3000 }, isLibrary: true, spacesLid: 1348 },
  // shortName: Libraries
  { id: 'business', name: 'C.B. "Bud" Johnston Library (Business)', shortName: 'Business Library', coords: { lat: 43.003991, lng: -81.278522 }, hours: { source: 'libcal', lid: 2995 }, isLibrary: true, spacesLid: 1347 },
  // shortName: Libraries
  { id: 'law', name: 'John and Dotsa Bitove Family Law Library', shortName: 'Law Library', coords: { lat: 43.006335, lng: -81.276403 }, hours: { source: 'libcal', lid: 2997 }, isLibrary: true },
  // shortName: Libraries
  { id: 'music', name: 'Music Library (Talbot College)', shortName: 'Music Library', coords: { lat: 43.007086, lng: -81.270719 }, hours: { source: 'libcal', lid: 2998 }, isLibrary: true },
  // shortName: Libraries hours feed ("Education"); the site now says Education Resource Centre
  { id: 'education', name: 'Education Resource Centre (Althouse)', shortName: 'Education Library', coords: { lat: 42.999922, lng: -81.27796 }, hours: { source: 'libcal', lid: 2996 }, isLibrary: true },
  // shortName: Libraries
  { id: 'archives', name: 'Archives and Research Collections Centre', shortName: 'Archives', coords: { lat: 43.007318, lng: -81.275629 }, hours: { source: 'libcal', lid: 2994 }, isLibrary: true },

  // ---- Affiliate colleges ----
  // shortName: huronu.ca/library ("Huron Library")
  { id: 'huron', name: 'Huron University College Library', shortName: 'Huron', coords: { lat: 43.0087105, lng: -81.2786155 }, hours: academic, isLibrary: true }, // OSM
  // shortName: Thrive
  { id: 'kings', name: "King's University College (Cardinal Carter Library)", shortName: "King's", coords: { lat: 43.011808, lng: -81.257894 }, hours: { source: 'static', scheduleId: 'kings-library' }, isLibrary: true }, // OSM (266 Epworth Ave)
  // shortName: Western Libraries ("Brescia Library Integration FAQ")
  { id: 'brescia', name: 'Brescia (former Beryl Ivey Library)', shortName: 'Brescia', coords: { lat: 43.0036024, lng: -81.2829929 }, hours: { source: 'static', scheduleId: 'brescia-commons' }, isLibrary: false }, // OSM

  // ---- Non-library campus buildings ----
  // shortName: Directory
  { id: 'ucc', name: 'University Community Centre (UCC)', shortName: 'UCC', coords: { lat: 43.0095, lng: -81.2747 }, hours: { source: 'static', scheduleId: 'ucc' }, isLibrary: false }, // approx
  // shortName: Ivey blog ("Social Science basement")
  { id: 'ssc', name: 'Social Science Centre', shortName: 'Social Science', coords: { lat: 43.0090, lng: -81.2766 }, hours: academic, isLibrary: false }, // approx
  // shortName: Directory
  { id: 'wirb', name: 'Western Interdisciplinary Research Building (WIRB)', shortName: 'WIRB', coords: { lat: 43.0118166, lng: -81.2709781 }, hours: academic, isLibrary: false }, // OSM
  // shortName: campus usage
  { id: 'pab', name: 'Physics & Astronomy Building', shortName: 'Physics', coords: { lat: 43.0087, lng: -81.2723 }, hours: academic, isLibrary: false }, // approx
  // shortName: campus usage
  { id: 'spencer', name: 'Spencer Engineering Building', shortName: 'Spencer Eng', coords: { lat: 43.0051924, lng: -81.2760884 }, hours: academic, isLibrary: false }, // OSM
  // shortName: campus usage
  { id: 'thompson', name: 'Thompson Engineering Building', shortName: 'Thompson Eng', coords: { lat: 43.0054, lng: -81.2748 }, hours: academic, isLibrary: false }, // approx
  // shortName: Directory
  { id: 'ivey', name: 'Richard Ivey Building', shortName: 'Ivey', coords: { lat: 43.0044245, lng: -81.278588 }, hours: academic, isLibrary: false }, // OSM
  // shortName: Directory, Ivey blog
  { id: 'sei', name: 'Ronald D. Schmeichel Building for Entrepreneurship and Innovation', shortName: 'SEI', coords: { lat: 43.0058, lng: -81.2790 }, hours: academic, isLibrary: false }, // approx
  // shortName: campus usage
  { id: 'rec-centre', name: 'Western Student Recreation Centre', shortName: 'Rec Centre', coords: { lat: 43.0031349, lng: -81.274268 }, hours: academic, isLibrary: false }, // OSM
  // shortName: Directory
  { id: 'somerville', name: 'Somerville House', shortName: 'Somerville House', coords: { lat: 43.0076917, lng: -81.2742818 }, hours: academic, isLibrary: false }, // OSM
  // shortName: Directory
  { id: 'fims-nursing', name: 'FIMS & Nursing Building', shortName: 'FIMS & Nursing', coords: { lat: 43.0099, lng: -81.2762 }, hours: academic, isLibrary: false }, // approx
  // shortName: Directory
  { id: 'nsc', name: 'Natural Sciences Centre', shortName: 'Natural Sciences', coords: { lat: 43.0107, lng: -81.2738 }, hours: academic, isLibrary: false }, // approx (beside Taylor Library)
  // shortName: campus usage
  { id: 'middlesex', name: 'Middlesex College', shortName: 'Middlesex', coords: { lat: 43.0093783, lng: -81.2701132 }, hours: academic, isLibrary: false }, // OSM
];
