// Hand-maintained links from LibWestern building ids to OpenStreetMap footprints.
// Needed where a building's hand-placed coordinate (see data/buildings.ts, "approx") falls outside its footprint
// or nearer to a neighbour. Each id was checked against the footprint's name tag in OpenStreetMap (2026-12-17).

/** LibWestern building id -> OSM object id ("way/123" or "relation/123"). */
export const CAMPUS_OVERRIDES: Record<string, string> = {
  // OSM's names for these two are the reverse of the real buildings (the "Social Science Center" way is the UCC
  // by position, and vice versa), so they are pinned by position, not name.
  ucc: 'way/141710484',
  ssc: 'way/141710486',
  pab: 'way/142286122', // "Physics Building"
  thompson: 'way/118764098', // "Thompson Engineering Building"
  nsc: 'way/116779542', // "Natural Sciences Building"
  kings: 'way/144835424', // "Cardinal Carter Library" (the library; the nearest footprint is a dormitory)
  'fims-nursing': 'way/558927474', // "FIMS & Nursing Building"
  business: 'relation/7379137', // the Johnston library is in the Richard Ivey Building
  sei: 'way/1300081894', // "Ronald D. Schmeichel Building for Entrepreneurship and Innovation"
};

/**
 * On the map, the key building's spots are shown as part of the target building (the same physical building).
 * An aliased id never claims a footprint itself.
 */
export const MAP_ALIASES: Record<string, string> = { ivey: 'business' };

/** Buildings with spots that intentionally have no footprint of their own on the map: id -> reason. */
export const UNMATCHED_OK: Record<string, string> = {};
