import { describe, expect, test } from 'vitest';
import { FADE_BAND, mapPresence } from '@/lib/map/edgeFade';

const bounds = { minX: -1600, maxX: 1700, minZ: -1000, maxZ: 1500 };

describe('mapPresence', () => {
  const at = mapPresence(bounds);

  test('whole across the middle of the map, gone at its edges and past them', () => {
    expect(at(0, 0)).toBe(1);
    expect(at(bounds.maxX - FADE_BAND, 0)).toBe(1);
    for (const [x, z] of [[-1600, 0], [1700, 0], [0, -1000], [0, 1500], [1900, 0], [0, -4000]]) expect(at(x, z)).toBe(0);
  });

  test('eases steadily from one to the other, with no step at either end', () => {
    let last = 1;
    for (let d = FADE_BAND; d >= 0; d -= 5) {
      const now = at(bounds.maxX - d, 0);
      expect(now).toBeLessThanOrEqual(last);
      expect(last - now).toBeLessThan(0.04);
      last = now;
    }
    expect(last).toBe(0);
    expect(at(bounds.maxX - FADE_BAND / 2, 0)).toBeCloseTo(0.5, 9);
  });

  test('rounds the corners: a corner is gone before the edges beside it', () => {
    const inset = FADE_BAND * 0.25;
    expect(at(bounds.maxX - inset, 0)).toBeGreaterThan(0);
    expect(at(bounds.maxX - inset, bounds.maxZ - inset)).toBe(0);
  });
});
