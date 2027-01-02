import { pointInPolygon } from './geo';
import type { XZ } from './types';

/** A straight piece of an outline. */
export type Piece = [XZ, XZ];

/** Corners sharper than 60 degrees are cut off this many offsets along each side. */
const CORNER_REACH = Math.tan(Math.PI / 3);
/** Pieces shorter than this (m) are not worth drawing. */
const TINY = 1e-3;

const lengthOf = ([a, b]: Piece): number => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Distance from a point to a straight piece. */
export function distanceTo([px, pz]: XZ, [[ax, az], [bx, bz]]: Piece): number {
  const dx = bx - ax;
  const dz = bz - az;
  const along = Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - ax - along * dx, pz - az - along * dz);
}

/** How far along `p` (0 to 1) it is crossed by `q`, or NaN. */
function crossedAt([a, b]: Piece, [c, d]: Piece): number {
  const px = b[0] - a[0];
  const pz = b[1] - a[1];
  const qx = d[0] - c[0];
  const qz = d[1] - c[1];
  const cross = px * qz - pz * qx;
  if (Math.abs(cross) < 1e-9) return NaN;
  const t = ((c[0] - a[0]) * qz - (c[1] - a[1]) * qx) / cross;
  const s = ((c[0] - a[0]) * pz - (c[1] - a[1]) * px) / cross;
  return s >= -1e-9 && s <= 1 + 1e-9 && t > 0 && t < 1 ? t : NaN;
}

/**
 * The outline `by` metres outside a footprint, in straight pieces without gaps (some overlap). It keeps that distance from
 * every wall, so it turns square corners and passes straight over a notch too narrow to go into.
 */
export function outlineAround(ring: readonly XZ[], by: number): Piece[] {
  const n = ring.length;
  const walls = ring.map((a, i): Piece => [a, ring[(i + 1) % n]]);
  const side = walls.reduce((sum, [a, b]) => sum + a[0] * b[1] - b[0] * a[1], 0) > 0 ? 1 : -1;
  const ways = walls.map((wall): XZ => {
    const length = lengthOf(wall) || 1;
    return [(wall[1][0] - wall[0][0]) / length, (wall[1][1] - wall[0][1]) / length];
  });
  /** How much longer than the walls the outline is where walls i and i + 1 meet: only round a corner that sticks out. */
  const reach = ways.map(([ux, uz], i) => {
    const [vx, vz] = ways[(i + 1) % n];
    const turn = side * Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz);
    return turn > 0 ? by * Math.min(CORNER_REACH, Math.tan(turn / 2)) : 0;
  });
  // Each wall's own line, moved out. They overrun one another in corners that turn in, and run through notches.
  const lines = walls.map(([a, b], i): Piece => {
    const [ux, uz] = ways[i];
    const before = reach[(i + n - 1) % n];
    const ox = side * uz * by;
    const oz = -side * ux * by;
    return [
      [a[0] + ox - ux * before, a[1] + oz - uz * before],
      [b[0] + ox + ux * reach[i], b[1] + oz + uz * reach[i]],
    ];
  });
  // Where a sharp corner was cut off, a piece across it.
  const caps = lines.map((line, i): Piece => [line[1], lines[(i + 1) % n][0]]).filter((_, i) => reach[i] === by * CORNER_REACH);

  // Cut every line where another crosses it, and keep the pieces that keep their distance.
  const pieces = [...lines, ...caps].flatMap((line, i, all) => {
    const [a, b] = line;
    const cuts = all.map((other, k) => (k === i ? NaN : crossedAt(line, other))).filter(t => !Number.isNaN(t));
    const stops = [0, ...cuts.sort((s, t) => s - t), 1];
    const point = (t: number): XZ => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    return stops.slice(1).flatMap((to, k): Piece[] => {
      const from = stops[k];
      const middle = point((from + to) / 2);
      const clear = walls.every(wall => distanceTo(middle, wall) >= by * 0.99) && !pointInPolygon(middle, [...ring]);
      return clear && (to - from) * lengthOf(line) >= TINY ? [[point(from), point(to)]] : [];
    });
  });
  // A line can leave a stub in a pocket it runs into, joined to the rest at one end only.
  const joined = (end: XZ, piece: Piece) => pieces.some(other => other !== piece && distanceTo(end, other) < by / 6);
  return pieces.filter(piece => lengthOf(piece) >= by || (joined(piece[0], piece) && joined(piece[1], piece)));
}
