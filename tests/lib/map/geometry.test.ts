import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { CAMERA_FOV, cameraStart, floorSlabs, MITER_LIMIT, ribbon, ribbons, ringRadius, ROAD_Y, settle, SLAB_GAP, stackHeight } from '@/lib/map/geometry';
import type { XZ } from '@/lib/map/types';

type V3 = [number, number, number];

const vertex = (positions: number[], i: number): V3 => [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]];

/** y component of (b - a) x (c - a): positive when the triangle faces up (+y). */
function upness(positions: number[], [ia, ib, ic]: number[]): number {
  const [ax, , az] = vertex(positions, ia);
  const [bx, , bz] = vertex(positions, ib);
  const [cx, , cz] = vertex(positions, ic);
  return (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
}

function triangles(indices: number[]): number[][] {
  const out: number[][] = [];
  for (let i = 0; i < indices.length; i += 3) out.push(indices.slice(i, i + 3));
  return out;
}

describe('ribbon', () => {
  test('a 2-point line is 4 vertices and 2 triangles offset by half the width', () => {
    const { positions, indices } = ribbon([[0, 0], [10, 0]], 4);
    expect(positions).toHaveLength(12);
    expect(indices).toHaveLength(6);
    expect(Math.max(...indices)).toBe(3);
    const vs = [0, 1, 2, 3].map(i => vertex(positions, i));
    for (const [, y] of vs) expect(y).toBe(ROAD_Y);
    expect(vs.map(([x]) => x)).toEqual([0, 0, 10, 10]);
    expect(vs.map(([, , z]) => Math.abs(z))).toEqual([2, 2, 2, 2]);
    expect(vs[0][2]).toBe(-vs[1][2]); // the two sides of a point straddle the line
    expect(vs[2][2]).toBe(-vs[3][2]);
  });

  test('the strip sits at y = 0.05', () => {
    expect(ROAD_Y).toBe(0.05);
  });

  test('every triangle faces up, whichever way the line runs', () => {
    const lines: XZ[][] = [[[0, 0], [10, 0], [10, 10]], [[10, 10], [10, 0], [0, 0]], [[0, 0], [-5, 7], [3, 20], [-8, 25]]];
    for (const line of lines) {
      const { positions, indices } = ribbon(line, 3);
      for (const t of triangles(indices)) expect(upness(positions, t)).toBeGreaterThan(0);
    }
  });

  test('a right-angle join gives a mitre of half-width x sqrt 2 and no NaN', () => {
    const { positions } = ribbon([[0, 0], [10, 0], [10, 10]], 2);
    expect(positions.every(Number.isFinite)).toBe(true);
    for (const i of [2, 3]) {
      const [x, , z] = vertex(positions, i);
      expect(Math.hypot(x - 10, z)).toBeCloseTo(Math.SQRT2, 6);
    }
  });

  test('sharp joins are clamped to the mitre limit', () => {
    const { positions } = ribbon([[0, 0], [10, 0], [0, 0.5]], 2); // a hairpin
    expect(positions.every(Number.isFinite)).toBe(true);
    for (const i of [2, 3]) {
      const [x, , z] = vertex(positions, i);
      expect(Math.hypot(x - 10, z)).toBeLessThanOrEqual(MITER_LIMIT * 1 + 1e-9);
    }
  });

  test('a full U-turn and repeated points give no NaN', () => {
    expect(ribbon([[0, 0], [10, 0], [0, 0]], 2).positions.every(Number.isFinite)).toBe(true);
    const dup = ribbon([[0, 0], [0, 0], [10, 0], [10, 0]], 4);
    expect(dup.positions).toHaveLength(12);
    expect(dup.positions.every(Number.isFinite)).toBe(true);
  });

  test('fewer than 2 distinct points draws nothing', () => {
    expect(ribbon([[3, 3]], 2)).toEqual({ positions: [], indices: [] });
    expect(ribbon([[3, 3], [3, 3]], 2)).toEqual({ positions: [], indices: [] });
  });
});

describe('ribbons', () => {
  test('concatenates strips and offsets the indices of later ones', () => {
    const one = ribbon([[0, 0], [10, 0]], 2);
    const both = ribbons([{ line: [[0, 0], [10, 0]], width: 2 }, { line: [[0, 5], [10, 5]], width: 2 }]);
    expect(both.positions).toHaveLength(24);
    expect(both.indices.slice(0, 6)).toEqual(one.indices);
    expect(both.indices.slice(6)).toEqual(one.indices.map(i => i + 4));
  });
});

describe('floorSlabs', () => {
  test('collapsed: equal slabs stacked flush', () => {
    expect(floorSlabs(30, 3, 0)).toEqual([{ y: 0, h: 10 }, { y: 10, h: 10 }, { y: 20, h: 10 }]);
  });

  test('exploded: 6 m gaps between slabs', () => {
    expect(SLAB_GAP).toBe(6);
    expect(floorSlabs(30, 3, 1)).toEqual([{ y: 0, h: 10 }, { y: 16, h: 10 }, { y: 32, h: 10 }]);
  });

  test('halfway exploded: half gaps; out-of-range amounts are clamped', () => {
    expect(floorSlabs(30, 3, 0.5)).toEqual([{ y: 0, h: 10 }, { y: 13, h: 10 }, { y: 26, h: 10 }]);
    expect(floorSlabs(30, 3, 2)).toEqual(floorSlabs(30, 3, 1));
    expect(floorSlabs(30, 3, -1)).toEqual(floorSlabs(30, 3, 0));
  });

  test('no floors, no slabs', () => {
    expect(floorSlabs(30, 0, 1)).toEqual([]);
  });
});

describe('stackHeight', () => {
  test('building height plus the gaps between floors', () => {
    expect(stackHeight(30, 3, 0)).toBe(30);
    expect(stackHeight(30, 3, 1)).toBe(42);
    expect(stackHeight(30, 1, 1)).toBe(30);
  });

  test('matches the top of the last slab', () => {
    const slabs = floorSlabs(10.5, 6, 1);
    const last = slabs[slabs.length - 1];
    expect(stackHeight(10.5, 6, 1)).toBeCloseTo(last.y + last.h, 9);
  });
});

describe('settle', () => {
  test('a rate of 10 covers about 95% of the way in 300 ms', () => {
    expect(settle(0, 1, 10, 0.3)).toBeCloseTo(1 - Math.exp(-3), 9);
    expect(settle(1, 0, 10, 0.3)).toBeCloseTo(Math.exp(-3), 9);
  });

  test('moves toward the target without overshooting, in small steps too', () => {
    let v = 0;
    for (let i = 0; i < 5; i++) {
      const next = settle(v, 1, 10, 1 / 60);
      expect(next).toBeGreaterThan(v);
      expect(next).toBeLessThanOrEqual(1);
      v = next;
    }
  });

  test('snaps onto the target once it is close, so animations can stop', () => {
    expect(settle(0.9995, 1, 10, 1 / 60)).toBe(1);
    expect(settle(0.0004, 0, 10, 1 / 60)).toBe(0);
    expect(settle(1, 1, 10, 1 / 60)).toBe(1);
  });
});

describe('ringRadius', () => {
  test('farthest vertex distance from a centre', () => {
    expect(ringRadius([[0, 0], [10, 0], [10, 10], [0, 10]], [5, 5])).toBeCloseTo(Math.hypot(5, 5), 9);
    expect(ringRadius([[0, 0], [30, 0], [0, 4]], [0, 0])).toBe(30);
  });
});

describe('cameraStart', () => {
  const bounds = { minX: -1586.2, maxX: 1751.3, minZ: -1013.4, maxZ: 1584.3 };

  test('looks at Weldon (the origin)', () => {
    expect(cameraStart(bounds).target).toEqual([0, 0, 0]);
  });

  test('from the south-east, about 900 m away, about 45 degrees up', () => {
    const { position } = cameraStart(bounds);
    const [x, y, z] = position;
    expect(x).toBeGreaterThan(0); // east
    expect(z).toBeGreaterThan(0); // south
    expect(x).toBeCloseTo(z, 6);
    const dist = Math.hypot(x, y, z);
    expect(dist).toBeGreaterThan(850);
    expect(dist).toBeLessThan(950);
    expect(Math.asin(y / dist)).toBeCloseTo(Math.PI / 4, 1);
  });

  test('keeps the target inside bounds that do not contain the origin', () => {
    const { target, position } = cameraStart({ minX: 100, maxX: 300, minZ: -50, maxZ: 50 });
    expect(target).toEqual([100, 0, 0]);
    expect(position[0]).toBeGreaterThan(100);
  });

  test('can have Weldon higher or lower on the screen, from the same distance and angle', () => {
    const level = cameraStart(bounds);
    for (const screenY of [0.225, 0.4, 0.6]) {
      const { position, target } = cameraStart(bounds, screenY);
      const camera = new PerspectiveCamera(CAMERA_FOV, 0.5, 3, 9000);
      camera.position.set(...position);
      camera.lookAt(...target);
      camera.updateMatrixWorld();
      const weldon = new Vector3(0, 0, 0).project(camera);
      expect(weldon.x).toBeCloseTo(0, 9);
      expect((1 - weldon.y) / 2).toBeCloseTo(screenY, 9);
      position.forEach((p, i) => expect(p - target[i]).toBeCloseTo(level.position[i] - level.target[i], 9));
    }
  });
});
