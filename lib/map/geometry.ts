// Pure geometry for the 3D campus scene. No three.js imports: the components turn these numbers into meshes.
// World space is the data's metres with y up: x = east, z = south (north is -z), Weldon Library at the origin.
import type { CampusData, XZ } from './types';

/** Height of road and path strips above the ground plane (m). */
export const ROAD_Y = 0.05;
/** A mitred join reaches at most this many half-widths from its point; sharper turns are clamped. */
export const MITER_LIMIT = 2;
/** Gap between floor slabs when a stack is fully exploded (m). */
export const SLAB_GAP = 6;

/** Flat triangle strip: xyz triples and triangle indices. */
export interface Strip {
  positions: number[];
  indices: number[];
}

/** Drops repeated consecutive points, which have no direction. */
function distinct(line: XZ[]): XZ[] {
  const out: XZ[] = [];
  for (const p of line) {
    const last = out[out.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) out.push(p);
  }
  return out;
}

/** Unit normal on the left of a->b (rotating the direction by 90 degrees). */
function normalOf(a: XZ, b: XZ): XZ {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len = Math.hypot(dx, dz);
  return [-dz / len, dx / len];
}

/**
 * Flat quad strip along `line` at y = ROAD_Y, `width` metres wide: two vertices per point (left side first),
 * two triangles per segment, all facing up. Joins are mitred and clamped to MITER_LIMIT half-widths.
 */
export function ribbon(line: XZ[], width: number): Strip {
  const pts = distinct(line);
  if (pts.length < 2) return { positions: [], indices: [] };
  const half = width / 2;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const before = i > 0 ? normalOf(pts[i - 1], pts[i]) : null;
    const after = i < pts.length - 1 ? normalOf(pts[i], pts[i + 1]) : null;
    const n0 = before ?? after!;
    const n1 = after ?? before!;
    let mx = n0[0] + n1[0];
    let mz = n0[1] + n1[1];
    const ml = Math.hypot(mx, mz);
    let reach = half;
    if (ml < 1e-9) {
      // A full U-turn: no mitre direction, so offset square to the incoming segment.
      [mx, mz] = n0;
    } else {
      mx /= ml;
      mz /= ml;
      const cos = mx * n0[0] + mz * n0[1];
      reach = Math.min(half / Math.max(cos, 1e-9), half * MITER_LIMIT);
    }
    const [x, z] = pts[i];
    positions.push(x + mx * reach, ROAD_Y, z + mz * reach, x - mx * reach, ROAD_Y, z - mz * reach);
    if (i > 0) {
      const a = (i - 1) * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  return { positions, indices };
}

/** Several ribbons in one strip (indices offset), ready for a single mesh. */
export function ribbons(roads: readonly { line: XZ[]; width: number }[]): Strip {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const road of roads) {
    const strip = ribbon(road.line, road.width);
    const base = positions.length / 3;
    for (const v of strip.positions) positions.push(v);
    for (const i of strip.indices) indices.push(i + base);
  }
  return { positions, indices };
}

/** One floor slab: bottom y and height (m). */
export interface Slab {
  y: number;
  h: number;
}

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

/** Equal slabs splitting `height` into `count` floors, bottom to top, with `exploded` (0..1) x SLAB_GAP between them. */
export function floorSlabs(height: number, count: number, exploded: number): Slab[] {
  if (count < 1) return [];
  const h = height / count;
  const step = h + clamp01(exploded) * SLAB_GAP;
  return Array.from({ length: count }, (_, i) => ({ y: i * step, h }));
}

/** Total height of a floor stack: the building plus the gaps between its floors. */
export function stackHeight(height: number, count: number, exploded: number): number {
  return height + Math.max(0, count - 1) * clamp01(exploded) * SLAB_GAP;
}

/** Within this of its target, an animated value snaps onto it, so on-demand rendering can go idle. */
const SETTLED = 1e-3;

/** Frame-rate independent exponential approach of `value` to `target` (`rate` per second, `dt` in seconds). */
export function settle(value: number, target: number, rate: number, dt: number): number {
  const next = target + (value - target) * Math.exp(-rate * dt);
  return Math.abs(next - target) < SETTLED ? target : next;
}

/** Distance from `center` to the farthest point of `ring`. */
export function ringRadius(ring: XZ[], center: XZ): number {
  let r = 0;
  for (const [x, z] of ring) r = Math.max(r, Math.hypot(x - center[0], z - center[1]));
  return r;
}

export interface CameraStart {
  position: [number, number, number];
  target: [number, number, number];
}

/** The map camera's vertical field of view (degrees). */
export const CAMERA_FOV = 40;
const START_DISTANCE = 900;
const START_ELEVATION = Math.PI / 4;

/**
 * Opening view: from the south-east, 45 degrees up, 900 m from what is in the middle, with Weldon (the origin, kept inside the
 * bounds) `screenY` down the screen, a fraction of the stage height.
 */
export function cameraStart(bounds: CampusData['bounds'], screenY = 0.5): CameraStart {
  const x = Math.min(bounds.maxX, Math.max(bounds.minX, 0));
  const z = Math.min(bounds.maxZ, Math.max(bounds.minZ, 0));
  const ground = START_DISTANCE * Math.cos(START_ELEVATION);
  // The line of sight to Weldon is this much flatter than the one to the middle, so Weldon is this much farther away.
  const flatter = Math.atan((1 - 2 * screenY) * Math.tan((CAMERA_FOV * Math.PI) / 360));
  const farther = ground * (Math.tan(START_ELEVATION) / Math.tan(START_ELEVATION - flatter) - 1);
  const diagonal = (d: number) => d * Math.SQRT1_2; // equal parts east (+x) and south (+z)
  return {
    position: [x + diagonal(ground + farther), START_DISTANCE * Math.sin(START_ELEVATION), z + diagonal(ground + farther)],
    target: [x + diagonal(farther), 0, z + diagonal(farther)],
  };
}
