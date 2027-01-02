import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { pointInPolygon } from '@/lib/map/geo';
import { type Inset, INSET_OUT, INSET_REACH, INSET_STEP, insetOf } from '@/lib/map/inset';
import type { CampusData, XZ } from '@/lib/map/types';

/** The distance at any point, as a graphics card reads it: blended from the four places round it. */
function read({ corner, size: [columns], bytes }: Inset, [x, z]: XZ): number {
  const [u, v] = [(x - corner[0]) / INSET_STEP, (z - corner[1]) / INSET_STEP];
  const [i, k] = [Math.floor(u), Math.floor(v)];
  const at = (column: number, row: number) => (bytes[row * columns + column] / 255) * (INSET_REACH + INSET_OUT) - INSET_OUT;
  const [s, t] = [u - i, v - k];
  return (1 - t) * ((1 - s) * at(i, k) + s * at(i + 1, k)) + t * ((1 - s) * at(i, k + 1) + s * at(i + 1, k + 1));
}

function toWalls([px, pz]: XZ, rings: XZ[][]): number {
  const distances = rings.flatMap(ring =>
    ring.map(([ax, az], i) => {
      const [bx, bz] = ring[(i + 1) % ring.length];
      const t = Math.min(1, Math.max(0, ((px - ax) * (bx - ax) + (pz - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)));
      return Math.hypot(px - ax - t * (bx - ax), pz - az - t * (bz - az));
    }),
  );
  return Math.min(...distances);
}

const HALL: XZ[] = [[0, 0], [40, 0], [40, 30], [0, 30]];
const COURT: XZ[] = [[15, 10], [25, 10], [25, 20], [15, 20]];

describe('insetOf', () => {
  test('counts metres in from the wall, whichever way the ring winds, and stops at its reach', () => {
    for (const ring of [HALL, [...HALL].reverse()]) {
      const inset = insetOf(ring);
      for (const d of [0, 0.4, 1, 1.3, 3.7]) {
        expect(read(inset, [20, d])).toBeCloseTo(d, 1);
        expect(read(inset, [40 - d, 15])).toBeCloseTo(d, 1);
      }
      expect(read(inset, [20, 15])).toBe(INSET_REACH);
    }
  });

  test('a slanting wall is as straight as one along the grid', () => {
    const turned = HALL.map(([x, z]): XZ => [x * 0.8 - z * 0.6, x * 0.6 + z * 0.8]);
    const inset = insetOf(turned);
    for (let along = 5; along < 35; along += 0.37) {
      for (const d of [0.1, 1, 1.3]) expect(Math.abs(read(inset, [along * 0.8 - d * 0.6, along * 0.6 + d * 0.8]) - d)).toBeLessThan(0.02);
    }
  });

  test('a courtyard has walls too, and is outside', () => {
    const inset = insetOf(HALL, [COURT]);
    expect(read(inset, [20, 9])).toBeCloseTo(1, 1);
    expect(read(inset, [20, 15])).toBe(-INSET_OUT);
  });

  test('is right all over the real buildings, but for a little rounding in the corners', () => {
    const { buildings } = JSON.parse(readFileSync(new URL('../../../public/campus.json', import.meta.url), 'utf8')) as CampusData;
    let places = 0;
    for (const { buildingId, ring, holes = [] } of buildings.filter(b => b.buildingId)) {
      const inset = insetOf(ring, holes);
      expect(inset.bytes).toHaveLength(inset.size[0] * inset.size[1]);
      const [xs, zs] = [0, 1].map(axis => ring.map(p => p[axis]));
      for (let x = Math.min(...xs) + 0.3; x < Math.max(...xs); x += 2.3) {
        for (let z = Math.min(...zs) + 0.3; z < Math.max(...zs); z += 2.3) {
          if (!pointInPolygon([x, z], ring) || holes.some(hole => pointInPolygon([x, z], hole))) continue;
          places++;
          expect(Math.abs(read(inset, [x, z]) - Math.min(INSET_REACH, toWalls([x, z], [ring, ...holes]))), `${buildingId} ${x} ${z}`).toBeLessThan(0.3);
        }
      }
    }
    expect(places).toBeGreaterThan(10_000);
  });
});
