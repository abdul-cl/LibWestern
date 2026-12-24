import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { centroid } from '@/lib/map/geo';
import { type Prism, prismPicker } from '@/lib/map/prisms';
import type { CampusData, XZ } from '@/lib/map/types';

const square = (cx: number, cz: number, half = 5): XZ[] => [
  [cx - half, cz - half],
  [cx + half, cz - half],
  [cx + half, cz + half],
  [cx - half, cz + half],
];

/** Distance from `from` towards `to` at which the ray first meets a block. */
function pick(prisms: Prism[], from: [number, number, number], to: [number, number, number]): number {
  const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const l = Math.hypot(...d);
  return prismPicker(prisms)(...from, d[0] / l, d[1] / l, d[2] / l);
}

describe('prismPicker', () => {
  const block: Prism = { ring: square(0, 0), height: 10 };

  test('meets a roof from above', () => {
    expect(pick([block], [0, 100, 0], [0, 0, 0])).toBeCloseTo(90, 9);
    expect(pick([block], [100, 110, 0], [0, 10, 0])).toBeCloseTo(Math.hypot(100, 100), 9);
  });

  test('meets the near wall of a block, whichever way its ring winds', () => {
    // Level with the roof at x = 15, so it passes under the roof line and meets the wall at x = 5.
    const from: [number, number, number] = [25, 20, 0];
    const wall = Math.hypot(20, 20);
    expect(pick([block], from, [0, -5, 0])).toBeCloseTo(wall, 9);
    expect(pick([{ ring: [...square(0, 0)].reverse(), height: 10 }], from, [0, -5, 0])).toBeCloseTo(wall, 9);
  });

  test('passes over a roof, beside a block, and short of one behind the pointer', () => {
    expect(pick([block], [100, 30, 0], [-100, 12, 0])).toBe(Infinity);
    expect(pick([block], [100, 100, 40], [0, 0, 40])).toBe(Infinity);
    expect(pick([block], [100, 100, 0], [200, 0, 0])).toBe(Infinity);
  });

  test('the nearest block wins, in either order', () => {
    const far: Prism = { ring: square(-40, 0), height: 10 };
    const from: [number, number, number] = [60, 12, 0];
    const to: [number, number, number] = [-40, 0, 0];
    const alone = pick([block], from, to);
    expect(alone).toBeLessThan(pick([far], from, to));
    expect(pick([block, far], from, to)).toBe(alone);
    expect(pick([far, block], from, to)).toBe(alone);
  });

  test('looks down through a courtyard, and meets its inner wall', () => {
    const cloister: Prism = { ring: square(0, 0, 20), holes: [square(0, 0, 10)], height: 10 };
    expect(pick([cloister], [0, 100, 0], [0, 0, 0])).toBe(Infinity);
    expect(pick([cloister], [15, 100, 0], [15, 0, 0])).toBeCloseTo(90, 9);
    // In over the courtyard, then down into the wall at x = -10.
    expect(pick([cloister], [10, 30, 0], [-15, 5, 0])).toBeCloseTo(Math.hypot(20, 20), 9);
  });

  test('a block the camera is inside is not in the way (its walls are not drawn from within)', () => {
    expect(pick([block], [0, 5, 0], [50, 0, 0])).toBe(Infinity);
  });

  test('a level or rising ray is fine too', () => {
    expect(pick([block], [50, 5, 0], [0, 5, 0])).toBeCloseTo(45, 9);
    expect(pick([block], [50, 1, 0], [0, 6, 0])).toBeCloseTo(Math.hypot(45, 4.5), 9);
    expect(pick([block], [50, 20, 0], [0, 40, 0])).toBe(Infinity);
  });

  test('no blocks, nothing in the way', () => {
    expect(pick([], [0, 100, 0], [0, 0, 0])).toBe(Infinity);
  });
});

describe('prismPicker on the campus', () => {
  const { buildings } = JSON.parse(readFileSync(new URL('../../../public/campus.json', import.meta.url), 'utf8')) as CampusData;
  const scenery = buildings.filter(b => !b.buildingId);
  const study = buildings.filter(b => b.buildingId);

  test('straight down, every study building is in the open', () => {
    const above = prismPicker(scenery);
    for (const b of study) {
      const [x, z] = centroid(b.ring);
      expect(above(x, 400, z, 0, -1, 0)).toBe(Infinity);
    }
  });

  test('a residence tower hides what stands behind it', () => {
    const tower = scenery.filter(b => b.campus).reduce((a, b) => (b.height > a.height ? b : a));
    const [x, z] = centroid(tower.ring);
    // A point on the ground 30 m past the tower, seen from low on its other side.
    const from: [number, number, number] = [x, 60, z + 300];
    const behind = Math.hypot(330, 60);
    expect(pick(scenery, from, [x, 0, z - 30])).toBeLessThan(behind - 20);
  });
});
