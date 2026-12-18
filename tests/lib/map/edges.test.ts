import { describe, expect, test } from 'vitest';
import { type EdgeInput, chipName, edgePointers } from '@/lib/map/edges';

const view = { top: 0, right: 800, bottom: 600, left: 0 };
const at = (id: string, x: number, y: number, behind = false): EdgeInput => ({ id, x, y, behind });

describe('edgePointers', () => {
  test('a building inside the view, in front of the camera, gets no pointer', () => {
    expect(edgePointers([at('a', 400, 300), at('b', 10, 590), at('c', 800, 0)], view)).toEqual([]);
  });

  test('far to the right: on the right inset edge, pointing right', () => {
    const [p, ...rest] = edgePointers([at('a', 5000, 300)], view);
    expect(rest).toEqual([]);
    expect(p.ids).toEqual(['a']);
    expect(p.x).toBeCloseTo(800 - 22);
    expect(p.y).toBeCloseTo(300);
    expect(p.angle).toBeCloseTo(0);
  });

  test('far up and to the left: the upper-left region, pointing up-left (angle -3pi/4)', () => {
    const [p] = edgePointers([at('a', 400 - 3000, 300 - 3000)], view);
    expect(p.angle).toBeCloseTo((-3 * Math.PI) / 4);
    expect(p.x).toBeLessThan(400);
    expect(p.y).toBeLessThan(300);
    // The ray from the centre meets the inset rectangle on its top edge here (it is wider than tall).
    expect(p.y).toBeCloseTo(22);
  });

  test('straight down: bottom inset edge, angle pi/2 (screen y is down)', () => {
    const [p] = edgePointers([at('a', 400, 9000)], view);
    expect(p.x).toBeCloseTo(400);
    expect(p.y).toBeCloseTo(600 - 22);
    expect(p.angle).toBeCloseTo(Math.PI / 2);
  });

  test('a view that is not at the stage origin keeps its centre and insets', () => {
    const [p] = edgePointers([at('a', 9000, 150)], { top: 100, right: 500, bottom: 300, left: 100 }, { inset: 10 });
    expect(p.x).toBeCloseTo(490);
    expect(p.angle).toBeCloseTo(0, 1);
  });

  test('behind the camera flips the direction (the projection mirrors the point)', () => {
    // Mirrored position is up-left of the centre: the building really lies down-right.
    const [p] = edgePointers([at('a', 300, 250, true)], view);
    expect(p.angle).toBeGreaterThan(0);
    expect(p.angle).toBeLessThan(Math.PI / 2);
    expect(p.x).toBeGreaterThan(400);
    expect(p.y).toBeGreaterThan(300);
    // Behind but inside the rect is still pointed to.
    expect(edgePointers([at('a', 400, 300, true)], view)).toHaveLength(1);
  });

  test('two buildings in nearly the same direction merge, nearest the centre first', () => {
    const out = edgePointers([at('far', 6000, 320), at('near', 1500, 305)], view);
    expect(out).toHaveLength(1);
    expect(out[0].ids).toEqual(['near', 'far']);
    expect(out[0].x).toBeCloseTo(800 - 22);
    expect(Math.abs(out[0].angle)).toBeLessThan(0.05);
  });

  test('pointers further apart than mergePx stay separate; mergePx is adjustable', () => {
    const inputs = [at('a', 5000, -4000), at('b', 5000, 4600)];
    expect(edgePointers(inputs, view)).toHaveLength(2);
    expect(edgePointers(inputs, view, { mergePx: 1000 })).toHaveLength(1);
  });

  test('merging works across the top-left corner, where the perimeter order wraps', () => {
    const out = edgePointers([at('up', -3000, -2900), at('left', -2900, -3000)], view);
    expect(out).toHaveLength(1);
    expect(out[0].ids.sort()).toEqual(['left', 'up']);
  });

  test('output goes clockwise round the perimeter from the top-left corner, whatever the input order', () => {
    const inputs = [at('left', -5000, 300), at('bottom', 400, 9000), at('top', 400, -9000), at('right', 9000, 300)];
    const ids = (xs: EdgeInput[]) => edgePointers(xs, view).map(p => p.ids[0]);
    expect(ids(inputs)).toEqual(['top', 'right', 'bottom', 'left']);
    expect(ids([...inputs].reverse())).toEqual(['top', 'right', 'bottom', 'left']);
  });

  test('a degenerate view or a point exactly at the centre (behind) stays finite', () => {
    const [p] = edgePointers([at('a', 400, 300, true)], view);
    expect(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.angle)).toBe(true);
    const [q] = edgePointers([at('a', 900, 0)], { top: 0, right: 10, bottom: 10, left: 0 });
    expect(Number.isFinite(q.x) && Number.isFinite(q.y)).toBe(true);
  });
});

describe('chipName', () => {
  test('short names stay whole; longer ones are cut to 10 characters with an ellipsis', () => {
    expect(chipName('Weldon')).toBe('Weldon');
    expect(chipName('Taylor Lib')).toBe('Taylor Lib');
    expect(chipName('D.B. Weldon Library')).toBe('D.B. Weld…');
    expect(Array.from(chipName('D.B. Weldon Library')).length).toBeLessThanOrEqual(10);
  });
});
