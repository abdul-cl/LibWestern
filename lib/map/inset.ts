import type { XZ } from './types';

// How far in from its walls each part of a roof is. Worked out once for each building, on a grid, for the shader that draws the
// edge round its roof: to measure from every wall at every pixel is too much for a small graphics card.

/** How far apart the places on the grid are (m). */
export const INSET_STEP = 0.5;
/** Distances are told apart up to this far in (m). */
export const INSET_REACH = 6;
/** And up to this far out, so that the distance passes evenly through zero where the walls are. */
export const INSET_OUT = 1;

export interface Inset {
  /** Where the first place is. */
  corner: XZ;
  /** How many places there are along x, and along z. */
  size: [number, number];
  /** The distance at each, along x first: INSET_OUT outside the walls is 0, and INSET_REACH inside them 255. */
  bytes: Uint8Array<ArrayBuffer>;
}

export function insetOf(ring: readonly XZ[], holes: readonly (readonly XZ[])[] = []): Inset {
  const walls = [ring, ...holes].flatMap(corners => corners.map((from, i): [XZ, XZ] => [from, corners[(i + 1) % corners.length]]));
  const [left, top, right, bottom] = [Math.min, Math.max].flatMap(most => [0, 1].map(axis => most(...ring.map(p => p[axis]))));
  const corner: XZ = [left - INSET_STEP, top - INSET_STEP];
  const size: [number, number] = [Math.ceil((right - corner[0]) / INSET_STEP) + 2, Math.ceil((bottom - corner[1]) / INSET_STEP) + 2];
  const [columns, rows] = size;

  // The distance to the nearest wall, squared. Each wall only counts for the places within reach of it: those in a strip along it.
  const away = new Float32Array(columns * rows).fill(INSET_REACH ** 2);
  const place = (at: number, from: number, count: number) => Math.min(count, Math.max(0, Math.ceil((at - from) / INSET_STEP)));
  for (const [[ax, az], [bx, bz]] of walls) {
    const dx = bx - ax;
    const dz = bz - az;
    const squared = dx * dx + dz * dz || 1;
    const across = dz === 0 ? Infinity : (INSET_REACH * Math.sqrt(squared)) / Math.abs(dz);
    const lastRow = place(Math.max(az, bz) + INSET_REACH, corner[1], rows);
    for (let row = place(Math.min(az, bz) - INSET_REACH, corner[1], rows); row < lastRow; row++) {
      const pz = corner[1] + row * INSET_STEP - az;
      const middle = ax + (dz === 0 ? 0 : (pz * dx) / dz);
      const lastColumn = place(Math.min(Math.max(ax, bx) + INSET_REACH, middle + across), corner[0], columns);
      for (let column = place(Math.max(Math.min(ax, bx) - INSET_REACH, middle - across), corner[0], columns); column < lastColumn; column++) {
        const px = corner[0] + column * INSET_STEP - ax;
        const along = Math.min(1, Math.max(0, (px * dx + pz * dz) / squared));
        const ox = px - along * dx;
        const oz = pz - along * dz;
        const i = row * columns + column;
        if (ox * ox + oz * oz < away[i]) away[i] = ox * ox + oz * oz;
      }
    }
  }

  const bytes = new Uint8Array(columns * rows);
  for (let row = 0; row < rows; row++) {
    const z = corner[1] + row * INSET_STEP;
    // A place is inside if a line to it from the west has crossed an odd number of walls.
    const crossings = walls.flatMap(([a, b]) => (a[1] > z === b[1] > z ? [] : [a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1])])).sort((a, b) => a - b);
    for (let column = 0, crossed = 0; column < columns; column++) {
      const x = corner[0] + column * INSET_STEP;
      while (crossed < crossings.length && crossings[crossed] <= x) crossed++;
      const i = row * columns + column;
      const distance = Math.sqrt(away[i]);
      const inward = crossed % 2 ? distance : -Math.min(distance, INSET_OUT);
      bytes[i] = Math.round(((inward + INSET_OUT) / (INSET_REACH + INSET_OUT)) * 255);
    }
  }
  return { corner, size, bytes };
}
