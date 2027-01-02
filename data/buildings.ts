import type { Building } from '@/lib/types';

// Coordinate sources:
//  - Libraries: given by the project owner / Western Libraries hours feed (lat/long of each location).
//  - "OSM": OpenStreetMap Nominatim lookup on 2026-12-16 (building centroid).
//  - "outline": the centre of the building's OpenStreetMap outline, linked by name in data/campus-overrides.ts.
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
  { id: 'business', name: 'C.B. “Bud” Johnston Library (Business)', shortName: 'Business Library', coords: { lat: 43.003991, lng: -81.278522 }, hours: { source: 'libcal', lid: 2995 }, isLibrary: true, spacesLid: 1347 },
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
  { id: 'huron', name: 'Huron University College Library', shortName: 'Huron', coords: { lat: 43.0087105, lng: -81.2786155 }, hours: { source: 'static', scheduleId: 'huron-library' }, isLibrary: true }, // OSM
  // shortName: Thrive
  { id: 'kings', name: "King's University College (Cardinal Carter Library)", shortName: "King's", coords: { lat: 43.011, lng: -81.256568 }, hours: { source: 'static', scheduleId: 'kings-library' }, isLibrary: true }, // outline
  // shortName: Western Libraries ("Brescia Library Integration FAQ")
  { id: 'brescia', name: 'West Campus (former Brescia)', shortName: 'Brescia', coords: { lat: 43.0028655, lng: -81.2820247 }, hours: academic, isLibrary: false }, // the Academic Pavilion, from Western's public building outlines

  // ---- Non-library campus buildings ----
  // shortName: Directory
  { id: 'ucc', name: 'University Community Centre (UCC)', shortName: 'UCC', coords: { lat: 43.00872, lng: -81.276234 }, hours: { source: 'static', scheduleId: 'ucc' }, isLibrary: false }, // outline
  // shortName: Ivey blog ("Social Science basement")
  { id: 'ssc', name: 'Social Science Centre', shortName: 'Social Science', coords: { lat: 43.009372, lng: -81.275252 }, hours: { source: 'static', scheduleId: 'ssc' }, isLibrary: false }, // outline
  // shortName: Directory
  { id: 'wirb', name: 'Western Interdisciplinary Research Building (WIRB)', shortName: 'WIRB', coords: { lat: 43.0118166, lng: -81.2709781 }, hours: academic, isLibrary: false }, // OSM
  // shortName: campus usage
  { id: 'pab', name: 'Physics & Astronomy Building', shortName: 'Physics', coords: { lat: 43.009773, lng: -81.272631 }, hours: academic, isLibrary: false }, // outline
  // shortName: campus usage
  { id: 'spencer', name: 'Spencer Engineering Building', shortName: 'Spencer Eng', coords: { lat: 43.0051924, lng: -81.2760884 }, hours: academic, isLibrary: false }, // OSM
  // shortName: campus usage
  { id: 'thompson', name: 'Thompson Engineering Building', shortName: 'Thompson Eng', coords: { lat: 43.004257, lng: -81.275329 }, hours: academic, isLibrary: false }, // outline
  // shortName: Directory
  { id: 'ivey', name: 'Richard Ivey Building', shortName: 'Ivey', coords: { lat: 43.0044245, lng: -81.278588 }, hours: { source: 'static', scheduleId: 'ivey' }, isLibrary: false }, // OSM
  // shortName: Directory, Ivey blog
  { id: 'sei', name: 'Ronald D. Schmeichel Building for Entrepreneurship and Innovation', shortName: 'SEI', coords: { lat: 43.007302, lng: -81.276325 }, hours: { source: 'static', scheduleId: 'sei' }, isLibrary: false }, // outline
  // shortName: campus usage
  { id: 'rec-centre', name: 'Western Student Recreation Centre', shortName: 'Rec Centre', coords: { lat: 43.0031349, lng: -81.274268 }, hours: { source: 'static', scheduleId: 'rec-centre' }, isLibrary: false }, // OSM
  // shortName: Directory
  { id: 'somerville', name: 'Somerville House', shortName: 'Somerville House', coords: { lat: 43.0076917, lng: -81.2742818 }, hours: academic, isLibrary: false }, // OSM
  // shortName: Directory
  { id: 'fims-nursing', name: 'FIMS & Nursing Building', shortName: 'FIMS & Nursing', coords: { lat: 43.006063, lng: -81.272584 }, hours: academic, isLibrary: false }, // outline
  // shortName: Directory
  { id: 'nsc', name: 'Natural Sciences Centre', shortName: 'Natural Sciences', coords: { lat: 43.010571, lng: -81.273138 }, hours: academic, isLibrary: false }, // outline
  // shortName: campus usage
  { id: 'middlesex', name: 'Middlesex College', shortName: 'Middlesex', coords: { lat: 43.0093783, lng: -81.2701132 }, hours: academic, isLibrary: false }, // OSM
  // shortName: Directory
  { id: 'thames-hall', name: 'Thames Hall', shortName: 'Thames Hall', coords: { lat: 43.006866, lng: -81.274390 }, hours: academic, isLibrary: false }, // outline
  // shortName: Directory
  { id: 'ncb', name: 'North Campus Building', shortName: 'North Campus', coords: { lat: 43.010398, lng: -81.269328 }, hours: academic, isLibrary: false }, // outline
  // shortName: campus usage
  { id: 'aceb', name: 'Amit Chakma Engineering Building (ACEB)', shortName: 'Amit Chakma Eng', coords: { lat: 43.004231, lng: -81.276306 }, hours: academic, isLibrary: false }, // outline
  // shortName: Directory
  { id: 'igab', name: 'International and Graduate Affairs Building', shortName: 'IGAB', coords: { lat: 43.007482, lng: -81.272274 }, hours: academic, isLibrary: false }, // outline
  // shortName: Directory
  { id: 'university-college', name: 'University College', shortName: 'University College', coords: { lat: 43.008596, lng: -81.273263 }, hours: academic, isLibrary: false }, // outline
  // shortName: Directory
  { id: 'cmlp', name: 'Claudette MacKay-Lassonde Pavilion', shortName: 'CMLP', coords: { lat: 43.004987, lng: -81.275422 }, hours: academic, isLibrary: false }, // outline
  // shortName: Directory
  { id: 'hsb', name: 'Arthur and Sonia Labatt Health Sciences Building', shortName: 'Health Sciences', coords: { lat: 43.005366, lng: -81.272829 }, hours: academic, isLibrary: false }, // outline
  // shortName: campus usage
  { id: 'kings-slc', name: "Darryl J. King Student Life Centre (King's)", shortName: "King's SLC", coords: { lat: 43.011208, lng: -81.256137 }, hours: academic, isLibrary: false }, // outline
];
