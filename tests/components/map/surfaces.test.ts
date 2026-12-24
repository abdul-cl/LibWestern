import { Color } from 'three';
import { describe, expect, test } from 'vitest';
import { areaSurface, fadeOut, groundSheet, outlineSurface, stripSurface } from '@/components/map/surfaces';
import { mapPresence } from '@/lib/map/edgeFade';
import { ribbons } from '@/lib/map/geometry';
import { THEME } from '@/lib/map/theme';
import type { XZ } from '@/lib/map/types';

const bounds = { minX: -1000, maxX: 1200, minZ: -800, maxZ: 900 };
const SQUARE: XZ[] = [[0, 0], [20, 0], [20, 20], [0, 20]];

describe('groundSheet', () => {
  test('lies flat under the whole map and its margin, facing up, in squares no larger than asked', () => {
    const sheet = groundSheet(bounds, 300, 50);
    sheet.computeBoundingBox();
    const { min, max } = sheet.boundingBox!;
    expect([min.x, min.z, max.x, max.z].map(Math.round)).toEqual([-1300, -1100, 1500, 1200]);
    expect(Math.abs(min.y) + Math.abs(max.y)).toBeLessThan(1e-6);
    const normal = sheet.getAttribute('normal');
    const position = sheet.getAttribute('position');
    for (let i = 0; i < normal.count; i++) expect(normal.getY(i)).toBeCloseTo(1, 6);
    expect(position.getX(1) - position.getX(0)).toBeLessThanOrEqual(50);
  });
});

describe('fadeOut', () => {
  test('a surface keeps its colour in the middle of the map and is the background\'s at the edge', () => {
    for (const paint of [THEME.ground, THEME.road, THEME.water, THEME.grass]) {
      const sheet = fadeOut(groundSheet(bounds, 300, 50), paint, mapPresence(bounds));
      const position = sheet.getAttribute('position');
      const tint = sheet.getAttribute('color');
      for (let i = 0; i < position.count; i++) {
        const [x, z] = [position.getX(i), position.getZ(i)];
        const outside = x <= bounds.minX || x >= bounds.maxX || z <= bounds.minZ || z >= bounds.maxZ;
        const middle = Math.abs(x) < 400 && Math.abs(z) < 400;
        if (!outside && !middle) continue;
        const shown = new Color(paint).multiply(new Color(tint.getX(i), tint.getY(i), tint.getZ(i)));
        expect(shown.getHexString()).toBe(new Color(outside ? THEME.bg : paint).getHexString());
      }
    }
  });
});

describe('outlineSurface', () => {
  test('a line of the width asked, that far outside the walls, square at the corners', () => {
    const line = outlineSurface(SQUARE, 2, 1.5)!;
    line.computeBoundingBox();
    const { min, max } = line.boundingBox!;
    for (const v of [min.x, min.z]) expect(v).toBeCloseTo(-3.5, 6);
    for (const v of [max.x, max.z]) expect(v).toBeCloseTo(23.5, 6);
    const position = line.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const [x, z] = [position.getX(i), position.getZ(i)];
      expect(x < -1.99 || x > 21.99 || z < -1.99 || z > 21.99).toBe(true);
    }
  });
});

describe('with nothing to draw', () => {
  test('there is no surface', () => {
    expect(areaSurface([])).toBeNull();
    expect(stripSurface(ribbons([]))).toBeNull();
  });
});
