// Hand-maintained links from LibWestern building ids to OpenStreetMap footprints, each checked against the footprint's
// name tag (2026-12-17). Without a link, a building takes the footprint its coordinate falls in or is nearest to.

/** LibWestern building id -> OSM object id ("way/123" or "relation/123"). */
export const CAMPUS_OVERRIDES: Record<string, string> = {
  ucc: 'way/141710486', // "University Community Center" (building:levels=4)
  ssc: 'way/141710484', // "Social Science Center"
  pab: 'way/142286122', // "Physics Building"
  thompson: 'way/118764098', // "Thompson Engineering Building"
  nsc: 'way/116779542', // "Natural Sciences Building"
  kings: 'way/144835424', // "Cardinal Carter Library" (the library; the nearest footprint is a dormitory)
  'fims-nursing': 'way/558927474', // "FIMS & Nursing Building"
  ivey: 'relation/7379137', // "Richard Ivey Building"
  sei: 'way/1300081894', // "Ronald D. Schmeichel Building for Entrepreneurship and Innovation"
  'thames-hall': 'way/118764095', // "Thames Hall"
  ncb: 'way/142286116', // "North Campus Building"
  aceb: 'way/626520018', // "Amit Chakma Engineering Building"
  igab: 'way/126668337', // "International & Graduate Affairs"
  'university-college': 'way/118764092', // "University College"
  cmlp: 'way/1203780928', // "Claudette Mackay-Lassonde Pavilion"
  hsb: 'way/126668543', // "Health Sciences Building"
  'kings-slc': 'way/452311875', // "Darryl J. King Student Life Centre"
  // "Brescia College": the St. James Building and the Academic Pavilion south of it, which has the lounge. The outline next to it
  // that is called "Brescia University College" is a residence, Clare Hall. (Western's public building outlines, 2027-01-02.)
  brescia: 'way/147379380',
};

/**
 * On the map, the key building's spots are shown as part of the target building (the same physical building).
 * An aliased id never claims a footprint itself.
 */
export const MAP_ALIASES: Record<string, string> = { business: 'ivey' };

/** The id a building goes by on the map. */
export const onMap = (buildingId: string): string => MAP_ALIASES[buildingId] ?? buildingId;

/** Buildings with spots that intentionally have no footprint of their own on the map: id -> reason. */
export const UNMATCHED_OK: Record<string, string> = {};
