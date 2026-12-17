import { describe, expect, test } from 'vitest';
import { centroid, heightFromTags, ORIGIN, pointInPolygon, polygonArea, project } from '@/lib/map/geo';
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

  test('a tiny height still gives at least one level', () => {
    expect(heightFromTags({ height: '2' })).toEqual({ height: 2, levels: 1 });
  });
});
