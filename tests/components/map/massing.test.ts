import { readFileSync } from 'node:fs';
import { type BufferGeometry, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { extrudeFootprint } from '@/components/map/footprint';
import { EDGE_ANGLE } from '@/components/map/look';
import { type Mass, massing, massingEdges } from '@/components/map/massing';
import type { CampusData, XZ } from '@/lib/map/types';

const SQUARE: XZ[] = [[0, 0], [10, 0], [10, 10], [0, 10]];
const mass = (m: Partial<Mass>): Mass => ({ ring: SQUARE, height: 6, left: 1, ...m });

interface Face {
  corners: [Vector3, Vector3, Vector3];
  /** The normal its winding gives it, scaled to its area. */
  facing: Vector3;
  /** The normal it is lit with. */
  lit: Vector3;
}

function faces(g: BufferGeometry): Face[] {
  const position = g.getAttribute('position');
  const normal = g.getAttribute('normal');
  const index = g.index;
  const count = index ? index.count : position.count;
  const out: Face[] = [];
  for (let i = 0; i < count; i += 3) {
    const [a, b, c] = [i, i + 1, i + 2].map(k => (index ? index.getX(k) : k));
    const corners: Face['corners'] = [a, b, c].map(k => new Vector3().fromBufferAttribute(position, k)) as Face['corners'];
    const facing = corners[1].clone().sub(corners[0]).cross(corners[2].clone().sub(corners[0])).multiplyScalar(0.5);
    out.push({ corners, facing, lit: new Vector3().fromBufferAttribute(normal, a) });
  }
  return out;
}

const area = (fs: Face[]): number => fs.reduce((s, f) => s + f.facing.length(), 0);
const roofs = (fs: Face[]): Face[] => fs.filter(f => f.lit.y > 0.5);
const walls = (fs: Face[]): Face[] => fs.filter(f => Math.abs(f.lit.y) < 0.5);

describe('massing', () => {
  test('a block has a roof at its height and walls from the ground, all facing out, and no underside', () => {
    for (const ring of [SQUARE, [...SQUARE].reverse()]) {
      const fs = faces(massing([mass({ ring })], '#2b241d'));
      expect(roofs(fs).length + walls(fs).length).toBe(fs.length);
      expect(area(roofs(fs))).toBeCloseTo(100, 6);
      expect(area(walls(fs))).toBeCloseTo(4 * 10 * 6, 6);
      for (const { corners, facing, lit } of fs) {
        expect(facing.clone().normalize().dot(lit)).toBeCloseTo(1, 6); // wound the way it is lit
        const middle = corners[0].clone().add(corners[1]).add(corners[2]).divideScalar(3);
        const outward = middle.clone().sub(new Vector3(5, 3, 5));
        expect(outward.dot(lit)).toBeGreaterThan(0);
        if (lit.y > 0.5) for (const c of corners) expect(c.y).toBe(6);
      }
    }
  });

  test('a courtyard is open, with walls facing into it', () => {
    const hole: XZ[] = [[3, 3], [7, 3], [7, 7], [3, 7]];
    for (const h of [hole, [...hole].reverse()]) {
      const fs = faces(massing([mass({ holes: [h] })], '#2b241d'));
      expect(area(roofs(fs))).toBeCloseTo(100 - 16, 6);
      const inner = walls(fs).filter(f => f.corners.every(c => c.x >= 3 && c.x <= 7 && c.z >= 3 && c.z <= 7));
      expect(area(inner)).toBeCloseTo(4 * 4 * 6, 6);
      for (const f of inner) {
        const middle = f.corners[0].clone().add(f.corners[1]).add(f.corners[2]).divideScalar(3);
        expect(new Vector3(5, middle.y, 5).sub(middle).dot(f.lit)).toBeGreaterThan(0);
      }
    }
  });

  test('blocks keep their colour, or as much of it as is left of the map there', () => {
    const g = massing([mass({}), mass({ left: 0 })], '#2b241d');
    const tint = g.getAttribute('color');
    const last = tint.count - 1;
    expect([tint.getX(0), tint.getY(0), tint.getZ(0)]).toEqual([1, 1, 1]);
    expect(tint.getX(last)).toBeLessThan(0.5);
  });

  test('nothing to build is an empty geometry', () => {
    expect(massing([], '#2b241d').getAttribute('position').count).toBe(0);
    expect(massingEdges([], '#3d342a', EDGE_ANGLE).getAttribute('position').count).toBe(0);
  });

  test('the real campus: the same roofs and walls as extruding every footprint, from half the vertices', () => {
    const { buildings } = JSON.parse(readFileSync(new URL('../../../public/campus.json', import.meta.url), 'utf8')) as CampusData;
    const scenery = buildings.filter(b => b.campus && !b.buildingId);
    const built = massing(scenery.map(b => ({ ...b, left: 1 })), '#2b241d');
    let roof = 0;
    let wall = 0;
    let vertices = 0;
    for (const b of scenery) {
      const g = extrudeFootprint(b.ring, b.holes, b.height);
      const fs = faces(g);
      roof += area(roofs(fs));
      wall += area(walls(fs));
      vertices += g.getAttribute('position').count;
    }
    const fs = faces(built);
    expect(area(roofs(fs)) / roof).toBeCloseTo(1, 5);
    expect(area(walls(fs)) / wall).toBeCloseTo(1, 5);
    for (const f of fs) if (f.facing.length() > 1e-3) expect(f.facing.clone().normalize().dot(f.lit)).toBeGreaterThan(0.999);
    expect(built.getAttribute('position').count).toBeLessThan(vertices / 2);
  });
});

describe('massingEdges', () => {
  const segments = (m: Mass[]) => {
    const p = massingEdges(m, '#3d342a', EDGE_ANGLE).getAttribute('position');
    return Array.from({ length: p.count / 2 }, (_, i) => [new Vector3().fromBufferAttribute(p, i * 2), new Vector3().fromBufferAttribute(p, i * 2 + 1)] as const);
  };

  test('outlines the roof and draws each corner', () => {
    const lines = segments([mass({})]);
    expect(lines.filter(([a, b]) => a.y === 6 && b.y === 6)).toHaveLength(4);
    const corners = lines.filter(([a, b]) => a.x === b.x && a.z === b.z);
    expect(corners).toHaveLength(4);
    for (const [a, b] of corners) expect(Math.abs(a.y - b.y)).toBe(6);
  });

  test('fade with their building', () => {
    const tint = massingEdges([mass({}), mass({ left: 0 })], '#3d342a', EDGE_ANGLE).getAttribute('color');
    expect(tint.getX(0)).toBe(1);
    expect(tint.getX(tint.count - 1)).toBeLessThan(0.5);
    expect(tint.getX(tint.count / 2 - 1)).toBe(1);
    expect(tint.getX(tint.count / 2)).toBe(tint.getX(tint.count - 1));
  });

  test('a rounded wall gets no line at every facet', () => {
    const round = Array.from({ length: 36 }, (_, i): XZ => [Math.cos((i * Math.PI) / 18) * 20, Math.sin((i * Math.PI) / 18) * 20]);
    const lines = segments([mass({ ring: round })]);
    expect(lines.filter(([a, b]) => a.x === b.x && a.z === b.z)).toHaveLength(0);
    expect(lines.filter(([a, b]) => a.y === 6 && b.y === 6)).toHaveLength(36);
  });
});
