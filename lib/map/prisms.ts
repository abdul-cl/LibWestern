import { pointInPolygon } from './geo';
import type { XZ } from './types';

/** A block standing on the ground: a footprint, its courtyards, and a height (m). */
export interface Prism {
  ring: XZ[];
  holes?: XZ[][];
  height: number;
}

/** How far along a ray (from o, in the unit direction d) it first enters a block; Infinity if it meets none. */
export type PrismPicker = (ox: number, oy: number, oz: number, dx: number, dy: number, dz: number) => number;

/** Longer than any sight line across the map (m), so a level ray has an end too. */
const FAR = 1e5;

/** Where the plan of the ray crosses `ring`, between `from` and `to` along it; Infinity if nowhere. */
function crossing(ring: XZ[], ox: number, oz: number, dx: number, dz: number, from: number, to: number): number {
  let nearest = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[j];
    const ex = ring[i][0] - ax;
    const ez = ring[i][1] - az;
    const cross = dx * ez - dz * ex;
    if (cross === 0) continue; // the ray runs along the wall
    const t = ((ax - ox) * ez - (az - oz) * ex) / cross;
    const s = ((ax - ox) * dz - (az - oz) * dx) / cross;
    if (s >= 0 && s <= 1 && t >= from && t <= to && t < nearest) nearest = t;
  }
  return nearest;
}

/** Numbers kept per block: its bounds (min and max x, min and max z) and its height. */
const STRIDE = 5;

/**
 * Finds the nearest of many blocks a ray enters, for pointing at the campus. It tests a few numbers per block and walks
 * the outline of only those the ray passes over, where a raycast against their merged mesh would test tens of thousands
 * of triangles on every pointer move.
 */
export function prismPicker(prisms: readonly Prism[]): PrismPicker {
  const boxes = new Float64Array(prisms.length * STRIDE);
  prisms.forEach(({ ring, height }, i) => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const [x, z] of ring) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
    boxes.set([minX, maxX, minZ, maxZ, height], i * STRIDE);
  });

  return (ox, oy, oz, dx, dy, dz) => {
    let nearest = Infinity;
    for (let i = 0, k = 0; i < prisms.length; i++, k += STRIDE) {
      const height = boxes[k + 4];
      // The stretch of the ray between the block's roof and the ground.
      let from = 0;
      let to = FAR;
      if (dy !== 0) {
        const roof = (height - oy) / dy;
        const ground = -oy / dy;
        from = Math.max(0, Math.min(roof, ground));
        to = Math.min(FAR, Math.max(roof, ground));
      } else if (oy < 0 || oy > height) continue;
      if (from > to || from >= nearest) continue;

      const x0 = ox + dx * from;
      const x1 = ox + dx * to;
      if ((x0 < boxes[k] && x1 < boxes[k]) || (x0 > boxes[k + 1] && x1 > boxes[k + 1])) continue;
      const z0 = oz + dz * from;
      const z1 = oz + dz * to;
      if ((z0 < boxes[k + 2] && z1 < boxes[k + 2]) || (z0 > boxes[k + 3] && z1 > boxes[k + 3])) continue;

      const { ring, holes } = prisms[i];
      const start: XZ = [x0, z0];
      if (pointInPolygon(start, ring) && !holes?.some(hole => pointInPolygon(start, hole))) {
        // In through the roof; or, from 0, the camera is inside the block, whose walls are not drawn from within.
        if (from > 0) nearest = from;
        continue;
      }
      nearest = Math.min(nearest, crossing(ring, ox, oz, dx, dz, from, to));
      if (holes) for (const hole of holes) nearest = Math.min(nearest, crossing(hole, ox, oz, dx, dz, from, to));
    }
    return nearest;
  };
}
