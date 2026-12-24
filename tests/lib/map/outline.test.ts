import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { pointInPolygon } from '@/lib/map/geo';
import { outlineAround, type Piece } from '@/lib/map/outline';
import type { CampusData, XZ } from '@/lib/map/types';

const SQUARE: XZ[] = [[0, 0], [20, 0], [20, 20], [0, 20]];

function toPiece([px, pz]: XZ, [[ax, az], [bx, bz]]: Piece): number {
  const t = Math.min(1, Math.max(0, ((px - ax) * (bx - ax) + (pz - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)));
  return Math.hypot(px - ax - t * (bx - ax), pz - az - t * (bz - az));
}

const toWalls = (p: XZ, ring: XZ[]): number => Math.min(...ring.map((a, i) => toPiece(p, [a, ring[(i + 1) % ring.length]])));

const length = ([a, b]: Piece): number => Math.hypot(b[0] - a[0], b[1] - a[1]);
const total = (pieces: Piece[]): number => pieces.reduce((sum, p) => sum + length(p), 0);
/** Points every half metre or so along the outline, its ends included. */
const walk = (pieces: Piece[]): XZ[] =>
  pieces.flatMap(p => {
    const steps = Math.ceil(length(p) * 2);
    return Array.from({ length: steps + 1 }, (_, k): XZ => [p[0][0] + ((p[1][0] - p[0][0]) * k) / steps, p[0][1] + ((p[1][1] - p[0][1]) * k) / steps]);
  });

/** Every end of a piece comes within about half a metre of another piece: a line almost two metres wide has no gaps there. */
function expectClosed(pieces: Piece[], name = '') {
  pieces.forEach((piece, i) => {
    for (const end of piece) {
      const gap = Math.min(...pieces.filter((_, k) => k !== i).map(other => toPiece(end, other)));
      expect(gap, `${name} at ${end}`).toBeLessThan(0.52);
    }
  });
}

describe('outlineAround', () => {
  test('goes round a block at the same distance from every wall, with square corners, whichever way the ring winds', () => {
    for (const ring of [SQUARE, [...SQUARE].reverse()]) {
      const pieces = outlineAround(ring, 3);
      expectClosed(pieces);
      expect(total(pieces)).toBeCloseTo(4 * 26, 6);
      expect(Math.max(...walk(pieces).map(([x]) => x))).toBeCloseTo(23, 6);
      expect(Math.min(...walk(pieces).map(([, z]) => z))).toBeCloseTo(-3, 6);
    }
  });

  test('follows a wide recess round, and passes straight over a narrow one', () => {
    const recess = (width: number): XZ[] => [[0, 0], [10, 0], [10, 8], [10 + width, 8], [10 + width, 0], [40, 0], [40, 20], [0, 20]];
    const inside = (pieces: Piece[]) => walk(pieces).filter(([x, z]) => x > 10 && x < 22 && z > -2.9 && z < 8);
    const wide = outlineAround(recess(12), 3);
    expectClosed(wide);
    expect(total(wide)).toBeCloseTo(2 * (46 + 26) + 2 * 8, 6);
    expect(inside(wide)).not.toEqual([]);
    const narrow = outlineAround(recess(4), 3);
    expectClosed(narrow);
    expect(inside(narrow)).toEqual([]);
  });

  test('cuts a needle-sharp corner short', () => {
    const pieces = outlineAround([[0, 0], [100, 1], [0, 2]], 3);
    expectClosed(pieces);
    expect(Math.max(...walk(pieces).map(([x]) => x))).toBeLessThan(107);
  });

  test('round every study building it has no gaps, keeps its distance to within a third of a metre, and never enters', () => {
    const { buildings } = JSON.parse(readFileSync(new URL('../../../public/campus.json', import.meta.url), 'utf8')) as CampusData;
    for (const { ring, buildingId } of buildings.filter(b => b.buildingId)) {
      const pieces = outlineAround(ring, 3.1);
      expectClosed(pieces, buildingId);
      for (const p of walk(pieces)) {
        expect(pointInPolygon(p, ring), `${buildingId} at ${p}`).toBe(false);
        expect(toWalls(p, ring), `${buildingId} at ${p}`).toBeGreaterThan(3.1 - 0.33);
        expect(toWalls(p, ring), `${buildingId} at ${p}`).toBeLessThan(6.3);
      }
      // All the way round: past the footprint on every side.
      const out = (axis: 0 | 1) => {
        const at = walk(pieces).map(p => p[axis]);
        const own = ring.map(p => p[axis]);
        return [Math.min(...own) - Math.min(...at), Math.max(...at) - Math.max(...own)];
      };
      for (const beyond of [...out(0), ...out(1)]) expect(beyond, buildingId).toBeGreaterThan(3);
    }
  });
});
