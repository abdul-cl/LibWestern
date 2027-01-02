import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import type { BufferGeometry } from 'three';
import { extrudeFootprint, outlineEdges } from '@/components/map/footprint';
import type { CampusData, XZ } from '@/lib/map/types';

function box(g: BufferGeometry) {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  return { min: [min.x, min.y, min.z], max: [max.x, max.y, max.z] };
}

function center(g: BufferGeometry): [number, number] {
  const { min, max } = box(g);
  return [(min[0] + max[0]) / 2, (min[2] + max[2]) / 2];
}

describe('extrudeFootprint', () => {
  test('keeps x east and z south and extrudes from the ground up', () => {
    const ring: XZ[] = [[-65, -98], [-55, -98], [-55, -88], [-65, -88]];
    const { min, max } = box(extrudeFootprint(ring, undefined, 14));
    const expected = { min: [-65, 0, -98], max: [-55, 14, -88] };
    min.forEach((v, i) => expect(v).toBeCloseTo(expected.min[i], 4));
    max.forEach((v, i) => expect(v).toBeCloseTo(expected.max[i], 4));
  });

  test('either ring winding gives the same solid', () => {
    const ring: XZ[] = [[0, 0], [10, 0], [10, 4], [0, 4]];
    const a = box(extrudeFootprint(ring, undefined, 3));
    const b = box(extrudeFootprint([...ring].reverse(), undefined, 3));
    expect(b).toEqual(a);
  });

  test('UCC ends up north of Weldon (towards -z) in the real data', () => {
    const campus = JSON.parse(readFileSync(new URL('../../../public/campus.json', import.meta.url), 'utf8')) as CampusData;
    const find = (id: string) => campus.buildings.find(b => b.buildingId === id)!;
    const ucc = center(extrudeFootprint(find('ucc').ring, find('ucc').holes, 1));
    const weldon = center(extrudeFootprint(find('weldon').ring, find('weldon').holes, 1));
    expect(ucc[1]).toBeLessThan(weldon[1] - 50);
  });

  test('has no uv attribute (nothing is textured) and keeps cap/wall groups', () => {
    const g = extrudeFootprint([[0, 0], [10, 0], [10, 10], [0, 10]], undefined, 5);
    expect(g.getAttribute('uv')).toBeUndefined();
    expect(g.groups.map(gr => gr.materialIndex)).toEqual([0, 1]);
  });
});

describe('outlineEdges', () => {
  /** A line's ends, each as x, y, z. */
  const lines = (g: BufferGeometry) => {
    const at: number[] = Array.from(g.getAttribute('position').array);
    return Array.from({ length: at.length / 6 }, (_, i) => at.slice(i * 6, i * 6 + 6));
  };
  const box: XZ[] = [[0, 0], [10, 0], [10, 6], [0, 6]];

  test('a box has four edges round its roof, and eight others', () => {
    const { rim, lines: rest } = outlineEdges(extrudeFootprint(box, undefined, 1), 20);
    expect(lines(rim)).toHaveLength(4);
    for (const line of lines(rim)) expect([line[1], line[4]]).toEqual([1, 1]);
    expect(lines(rest)).toHaveLength(8);
    for (const line of lines(rest)) expect(Math.min(line[1], line[4])).toBeCloseTo(0, 9);
  });

  test('a courtyard has a rim too', () => {
    const { rim } = outlineEdges(extrudeFootprint(box, [[[3, 2], [3, 4], [7, 4], [7, 2]]], 1), 20);
    expect(lines(rim)).toHaveLength(8);
  });
});
