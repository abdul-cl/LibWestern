import { describe, expect, test } from 'vitest';
import { centroid, clipLine, clipPolygon, heightFromTags, ORIGIN, pointInPolygon, polygonArea, project } from '@/lib/map/geo';
import type { XZ } from '@/lib/map/types';

describe('project', () => {
  test('the origin is [0, 0]', () => {
    expect(project(ORIGIN.lat, ORIGIN.lng)).toEqual([0, 0]);
  });

  test('0.001 degrees north is about 110.5 m up (negative z)', () => {
    const [x, z] = project(ORIGIN.lat + 0.001, ORIGIN.lng);
    expect(x).toBe(0);
    expect(z).toBeCloseTo(-110.5, 1);
  });

  test('east is positive x, scaled by cos(latitude)', () => {
    const [x, z] = project(ORIGIN.lat, ORIGIN.lng + 0.001);
    expect(z).toBe(0);
    expect(x).toBeCloseTo(0.001 * Math.cos((ORIGIN.lat * Math.PI) / 180) * 111320, 1);
  });
});

const square: XZ[] = [[0, 0], [10, 0], [10, 10], [0, 10]];
const concave: XZ[] = [[0, 0], [10, 0], [10, 10], [6, 10], [6, 4], [4, 4], [4, 10], [0, 10]]; // a U shape

describe('polygons', () => {
  test('centroid of a square', () => {
    expect(centroid(square)).toEqual([5, 5]);
  });

  test('polygonArea is absolute (either winding)', () => {
    expect(polygonArea(square)).toBe(100);
    expect(polygonArea([...square].reverse())).toBe(100);
  });

  test('pointInPolygon inside, outside and in the notch of a concave ring', () => {
    expect(pointInPolygon([5, 5], square)).toBe(true);
    expect(pointInPolygon([15, 5], square)).toBe(false);
    expect(pointInPolygon([2, 8], concave)).toBe(true);
    expect(pointInPolygon([5, 8], concave)).toBe(false); // inside the U's notch
    expect(pointInPolygon([5, 2], concave)).toBe(true);
  });

  test('pointInPolygon just either side of each edge, in either winding', () => {
    for (const ring of [square, [...square].reverse()]) {
      for (const p of [[0.1, 5], [9.9, 5], [5, 0.1], [5, 9.9]] as XZ[]) expect(pointInPolygon(p, ring)).toBe(true);
      for (const p of [[-0.1, 5], [10.1, 5], [5, -0.1], [5, 10.1]] as XZ[]) expect(pointInPolygon(p, ring)).toBe(false);
    }
  });

  test('pointInPolygon counts a ray through a vertex once', () => {
    const diamond: XZ[] = [[5, 0], [10, 5], [5, 10], [0, 5]];
    expect(pointInPolygon([2, 5], diamond)).toBe(true);
    expect(pointInPolygon([-2, 5], diamond)).toBe(false);
    expect(pointInPolygon([-2, 0], diamond)).toBe(false); // grazes the bottom tip
    expect(pointInPolygon([-2, 10], diamond)).toBe(false); // grazes the top tip
  });

  test('pointInPolygon level with a horizontal edge but beside the ring is outside', () => {
    expect(pointInPolygon([-5, 4], concave)).toBe(false);
    expect(pointInPolygon([2, 4], concave)).toBe(true); // level with the notch floor, in the left arm
    expect(pointInPolygon([8, 4], concave)).toBe(true);
  });
});

describe('heightFromTags', () => {
  test('a height tag in metres, with or without the unit', () => {
    expect(heightFromTags({ height: '12 m' })).toEqual({ height: 12, levels: 3 });
    expect(heightFromTags({ height: '12' })).toEqual({ height: 12, levels: 3 });
  });

  test('levels times 3.5', () => {
    expect(heightFromTags({ 'building:levels': '4' })).toEqual({ height: 14, levels: 4 });
  });

  test('institutional building types default to 3 levels', () => {
    expect(heightFromTags({ building: 'university' })).toEqual({ height: 10.5, levels: 3 });
  });

  test('everything else defaults to 2 levels, unless inside a campus polygon', () => {
    expect(heightFromTags({ building: 'house' })).toEqual({ height: 7, levels: 2 });
    expect(heightFromTags({ building: 'yes' }, true)).toEqual({ height: 10.5, levels: 3 });
  });

  test('a decimal comma', () => {
    expect(heightFromTags({ height: '12,5' })).toEqual({ height: 12.5, levels: 4 });
    expect(heightFromTags({ height: '12,5 m' })).toEqual({ height: 12.5, levels: 4 });
  });

  test('feet, with or without inches, become metres to 0.1', () => {
    expect(heightFromTags({ height: "40'" }).height).toBe(12.2);
    expect(heightFromTags({ height: '40 ft' }).height).toBe(12.2);
    expect(heightFromTags({ height: '40 feet' }).height).toBe(12.2);
    expect(heightFromTags({ height: `40'6"` }).height).toBe(12.3);
  });

  test('a junk height is ignored in favour of the other tags', () => {
    for (const height of ['', 'tall', '12;15', '12-15', '1,200', '12abc', 'approx 12', '-4', '0', `'6"`]) {
      expect(heightFromTags({ height, 'building:levels': '4' }), height).toEqual({ height: 14, levels: 4 });
    }
  });

  test('a tiny height still gives at least one level', () => {
    expect(heightFromTags({ height: '2' })).toEqual({ height: 2, levels: 1 });
  });
});

describe('clipping', () => {
  const rect = { minX: 0, maxX: 10, minZ: 0, maxZ: 10 };

  test('a polygon half outside is cut at the edge', () => {
    const clipped = clipPolygon([[5, 2], [15, 2], [15, 8], [5, 8]], rect);
    expect(polygonArea(clipped)).toBe(30);
    expect(Math.max(...clipped.map((p) => p[0]))).toBe(10);
  });

  test('a polygon wholly outside disappears; one wholly inside is unchanged', () => {
    expect(clipPolygon([[20, 20], [30, 20], [30, 30]], rect)).toEqual([]);
    expect(polygonArea(clipPolygon(square, rect))).toBe(100);
  });

  test('a polygon that swallows the rectangle becomes the rectangle', () => {
    expect(polygonArea(clipPolygon([[-50, -50], [50, -50], [50, 50], [-50, 50]], rect))).toBe(100);
  });

  test('a line crossing out and back splits into two pieces', () => {
    const pieces = clipLine([[2, 5], [15, 5], [15, 8], [8, 8]], rect);
    expect(pieces).toEqual([
      [[2, 5], [10, 5]],
      [[10, 8], [8, 8]],
    ]);
  });

  test('rounding never leaves a repeated vertex in a ring, including across the closing edge', () => {
    expect(clipPolygon([[1, 1], [5, 1], [5.01, 1.01], [5, 5], [1.02, 1.02]], rect)).toEqual([[1, 1], [5, 1], [5, 5]]);
  });

  test('a ring clipped or rounded down to nothing is dropped', () => {
    expect(clipPolygon([[10, 2], [15, 2], [15, 8], [10, 8]], rect)).toEqual([]); // only shares an edge
    expect(clipPolygon([[10, 10], [15, 10], [15, 15]], rect)).toEqual([]); // only touches a corner
    expect(clipPolygon([[1, 1], [1.01, 1], [1.01, 1.01]], rect)).toEqual([]);
  });

  test('a line that only touches the rectangle leaves no zero-length piece', () => {
    expect(clipLine([[-5, 5], [5, -5]], rect)).toEqual([]);
    expect(clipLine([[10, 5], [15, 5]], rect)).toEqual([]);
    expect(clipLine([[3, 3], [3, 3]], rect)).toEqual([]);
  });

  test('a line piece never repeats a point', () => {
    expect(clipLine([[1, 1], [1, 1], [2, 2], [2.01, 2.01], [3, 1]], rect)).toEqual([[[1, 1], [2, 2], [3, 1]]]);
    expect(clipLine([[5, 5], [10, 5], [15, 5]], rect)).toEqual([[[5, 5], [10, 5]]]);
  });

  test('a line wholly outside is dropped; one inside is kept whole', () => {
    expect(clipLine([[20, 0], [30, 0]], rect)).toEqual([]);
    expect(clipLine([[1, 1], [2, 2], [3, 1]], rect)).toEqual([[[1, 1], [2, 2], [3, 1]]]);
  });
});
