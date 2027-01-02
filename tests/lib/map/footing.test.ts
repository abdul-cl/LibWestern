import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { footing } from '@/lib/map/footing';
import { centroid, pointInPolygon } from '@/lib/map/geo';
import { distanceTo } from '@/lib/map/outline';
import type { CampusData, XZ } from '@/lib/map/types';

const toWalls = (p: XZ, rings: XZ[][]): number => Math.min(...rings.flatMap(ring => ring.map((a, i) => distanceTo(p, [a, ring[(i + 1) % ring.length]]))));

describe('footing', () => {
  test('is the middle of a plain block', () => {
    expect(footing([[0, 0], [40, 0], [40, 30], [0, 30]])).toEqual([20, 15]);
  });

  test('is on the roof of one with wings, which has its middle outside or by a wall', () => {
    const horseshoe: XZ[] = [[0, 0], [60, 0], [60, 60], [45, 60], [45, 15], [15, 15], [15, 60], [0, 60]];
    const corner: XZ[] = [[0, 0], [60, 0], [60, 20], [20, 20], [20, 60], [0, 60]];
    for (const ring of [horseshoe, [...horseshoe].reverse(), corner]) {
      const p = footing(ring);
      expect(pointInPolygon(p, ring)).toBe(true);
      expect(toWalls(p, [ring])).toBeGreaterThan(5);
    }
  });

  test('is beside a courtyard, not in it, and no further away than it has to be', () => {
    const ring: XZ[] = [[0, 0], [60, 0], [60, 60], [0, 60]];
    const court: XZ[] = [[20, 20], [40, 20], [40, 40], [20, 40]];
    const p = footing(ring, [court]);
    expect(pointInPolygon(p, court)).toBe(false);
    expect(toWalls(p, [ring, court])).toBeGreaterThan(5);
    expect(Math.hypot(p[0] - 30, p[1] - 30)).toBeLessThan(18);
  });

  test('stays in the middle of one that is narrow all over', () => {
    expect(footing([[0, 0], [50, 0], [50, 6], [0, 6]])).toEqual([25, 3]);
  });

  test('is the middle of a shape with no room at all', () => {
    const line: XZ[] = [[0, 0], [10, 0], [20, 0]];
    expect(footing(line)).toEqual(centroid(line));
  });

  test('every study building has its label on its own roof, clear of the edge', () => {
    const { buildings } = JSON.parse(readFileSync(new URL('../../../public/campus.json', import.meta.url), 'utf8')) as CampusData;
    for (const { buildingId, ring, holes = [] } of buildings.filter(b => b.buildingId)) {
      const p = footing(ring, holes);
      expect(pointInPolygon(p, ring) && !holes.some(hole => pointInPolygon(p, hole)), buildingId).toBe(true);
      expect(toWalls(p, [ring, ...holes]), buildingId).toBeGreaterThan(5);
    }
  });
});
