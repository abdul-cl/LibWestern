import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import type { BufferGeometry } from 'three';
import { extrudeFootprint } from '@/components/map/footprint';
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
