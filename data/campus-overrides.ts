// Hand-maintained links from LibWestern building ids to OpenStreetMap footprints.
// Needed where a building's hand-placed coordinate (see data/buildings.ts, "approx") falls outside its footprint
// or nearer to a neighbour. Each id was checked against the footprint's name tag in OpenStreetMap (2026-12-17).

/** LibWestern building id -> OSM object id ("way/123" or "relation/123"). */
export const CAMPUS_OVERRIDES: Record<string, string> = {
  // These two follow OpenStreetMap's names, not our approximate coordinates in data/buildings.ts.
  ucc: 'way/141710486', // "University Community Center" (building:levels=4)
  ssc: 'way/141710484', // "Social Science Center"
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
