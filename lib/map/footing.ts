import { centroid, pointInPolygon } from './geo';
import { distanceTo, type Piece } from './outline';
import type { XZ } from './types';

/** How far from every wall a label stands, if its building is that wide (m). */
const CLEAR = 6;
/** How far apart the places are that it can go to (m). */
const STEP = 2;
/** How many metres away from the middle it goes to get a metre further from a wall. */
const WORTH = 4;

/**
 * Where on a building's roof its label stands: in the middle. If that is outside the walls or close to one, as in a building with
 * wings or a courtyard, it is the best place near there.
 */
export function footing(ring: XZ[], holes: XZ[][] = []): XZ {
  const middle = centroid(ring);
  const walls = [ring, ...holes].flatMap(corners => corners.map((a, i): Piece => [a, corners[(i + 1) % corners.length]]));
  /** How many metres are missing between a place and the nearest wall. */
  const missing = (p: XZ): number => {
    if (!pointInPolygon(p, ring) || holes.some(hole => pointInPolygon(p, hole))) return Infinity;
    return Math.max(0, CLEAR - Math.min(...walls.map(wall => distanceTo(p, wall))));
  };
  let best = middle;
  let cost = WORTH * missing(middle);
  // Round and round, further and further from the middle, until no place is worth going to.
  const end = Math.max(...ring.map(([x, z]) => Math.hypot(x - middle[0], z - middle[1])));
  for (let away = STEP; away < Math.min(cost, end); away += STEP) {
    const places = Math.ceil((2 * Math.PI * away) / STEP);
    for (let i = 0; i < places; i++) {
      const turn = (2 * Math.PI * i) / places;
      const p: XZ = [middle[0] + away * Math.cos(turn), middle[1] + away * Math.sin(turn)];
      const c = away + WORTH * missing(p);
      if (c < cost) [best, cost] = [p, c];
    }
  }
  return best;
}
