import { describe, expect, test } from 'vitest';
import { type EdgeInput, chipName, createEdgeScratch, edgePointers, edgePointersInto, isAnchorSeen, maxEdgeChips } from '@/lib/map/edges';

const view = { top: 0, right: 800, bottom: 600, left: 0 };
const at = (id: string, x: number, y: number, behind = false): EdgeInput => ({ id, x, y, behind });

/** Whether `p` lies on the rim pointers sit on: the edges of `view` shrunk by the default inset (22 px). */
function onRim(p: { x: number; y: number }): boolean {
  const eps = 1e-6;
  const [l, r, t, b] = [view.left + 22, view.right - 22, view.top + 22, view.bottom - 22];
  const alongTopOrBottom = p.x >= l - eps && p.x <= r + eps && (Math.abs(p.y - t) < eps || Math.abs(p.y - b) < eps);
  const alongLeftOrRight = p.y >= t - eps && p.y <= b + eps && (Math.abs(p.x - l) < eps || Math.abs(p.x - r) < eps);
  return alongTopOrBottom || alongLeftOrRight;
}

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

  test('pointers further apart than a chip stay separate; mergeX and mergeY are adjustable', () => {
    const inputs = [at('a', 5000, -4000), at('b', 5000, 4600)];
    expect(edgePointers(inputs, view)).toHaveLength(2);
    expect(edgePointers(inputs, view, { mergeX: 1000, mergeY: 1000 })).toHaveLength(1);
  });

  test('merging is by chip size: wide apart along a rim edge, tight across it', () => {
    // Top edge: pointers 100 px apart merge (< mergeX 110), 150 px apart do not.
    const top = (dx: number) => at(`t${dx}`, 400 + dx, -9000);
    expect(edgePointers([top(-1672), top(1672)], view)).toHaveLength(1);
    expect(edgePointers([top(-2500), top(2500)], view)).toHaveLength(2);
    // Right edge: pointers 25 px apart merge (< mergeY 30), 40 px apart do not.
    const right = (y: number) => at(`r${y}`, 900, y);
    expect(edgePointers([right(200), right(233.1)], view)).toHaveLength(1);
    expect(edgePointers([right(200), right(253)], view)).toHaveLength(2);
  });

  test('merging is greedy against the first of a group: a chain does not run on', () => {
    // On the right edge at y ~224, ~249, ~274: neighbours 25 px apart, the ends 50 px.
    const out = edgePointers([at('a', 900, 200), at('b', 900, 233), at('c', 900, 266)], view);
    expect(out.map(p => p.ids)).toEqual([['a', 'b'], ['c']].map(ids => expect.arrayContaining(ids)));
    expect(out).toHaveLength(2);
  });

  test('maxChips: the closest neighbours merge until the limit holds', () => {
    const tiny = { mergeX: 1, mergeY: 1 }; // no merging by chip size
    const inputs = [at('top', 400, -9000), at('right', 900, 100), at('rightB', 900, 160), at('bottom', 400, 9000), at('left', -9000, 300)];
    expect(edgePointers(inputs, view, tiny)).toHaveLength(5);
    expect(edgePointers(inputs, view, { ...tiny, maxChips: 4 }).map(p => p.ids.length).sort()).toEqual([1, 1, 1, 2]);
    const three = edgePointers(inputs, view, { ...tiny, maxChips: 3 });
    expect(three).toHaveLength(3);
    expect(three.flatMap(p => p.ids).sort()).toEqual(['bottom', 'left', 'right', 'rightB', 'top']);
    const one = edgePointers(inputs, view, { ...tiny, maxChips: 1 });
    expect(one).toHaveLength(1);
    expect(one[0].ids).toHaveLength(5);
    // The merged pair is the closest one.
    expect(edgePointers(inputs, view, { ...tiny, maxChips: 4 }).find(p => p.ids.length === 2)?.ids.sort()).toEqual(['right', 'rightB']);
  });

  test('maxChips can merge the last pointer into the first, across the top-left corner', () => {
    const tiny = { mergeX: 1, mergeY: 1 };
    const inputs = [at('top', -100, -100), at('left', -200, -100), at('bottom', 400, 9000)];
    const out = edgePointers(inputs, view, { ...tiny, maxChips: 2 });
    expect(out).toHaveLength(2);
    expect(out.find(p => p.ids.length === 2)?.ids.sort()).toEqual(['left', 'top']);
  });

  test('a chip the cap merges across a corner sits on the rim along its mean angle, not inside the view', () => {
    const tiny = { mergeX: 1, mergeY: 1 }; // only the cap merges
    // One on the top edge near the top-right corner, one on the right edge just below that corner.
    const out = edgePointers([at('up', 700, -5000), at('right', 5000, 250)], view, { ...tiny, maxChips: 1 });
    expect(out).toHaveLength(1);
    const [p] = out;
    expect([...p.ids].sort()).toEqual(['right', 'up']);
    expect(onRim(p)).toBe(true);
    // It sits where its arrow points from the view centre.
    expect(Math.atan2(p.y - 300, p.x - 400)).toBeCloseTo(p.angle, 9);
  });

  test('a chip merged by size across the top-left corner sits on the rim too', () => {
    const [p] = edgePointers([at('up', -100, -100), at('left', -200, -100)], view);
    expect(p.ids).toHaveLength(2);
    expect(onRim(p)).toBe(true);
    expect(Math.atan2(p.y - 300, p.x - 400)).toBeCloseTo(p.angle, 9);
  });

  test('every chip, merged or not, sits on the rim, whatever the cap', () => {
    const inputs = [at('a', 700, -5000), at('b', 5000, 250), at('c', 5000, 560), at('d', 300, 9000), at('e', -900, 650), at('f', -100, -100)];
    for (const maxChips of [1, 2, 3, 4, 6]) {
      for (const p of edgePointers(inputs, view, { maxChips })) expect(onRim(p), `maxChips ${maxChips}: ${p.ids.join('+')}`).toBe(true);
    }
  });

  test('the circular mean of angles either side of pi is pi, not 0', () => {
    // Left of the centre, a little above and below: angles about +3.11 and -3.11.
    const out = edgePointers([at('a', -600, 300 + 30), at('b', -600, 300 - 30)], view);
    expect(out).toHaveLength(1);
    expect(Math.abs(out[0].angle)).toBeGreaterThan(3.1);
  });

  test('merging works across the top-left corner, where the perimeter order wraps', () => {
    // One pointer on the top edge just right of the corner, one on the left edge just below it: the first and last in rim order.
    const out = edgePointers([at('up', -100, -100), at('left', -200, -100)], view);
    expect(out).toHaveLength(1);
    expect(out[0].ids.sort()).toEqual(['left', 'up']);
  });

  test('the last pointer in rim order merges into the first across the top-left corner, with another between them', () => {
    // up: top edge just right of the corner (first in rim order); right: far from both; left: left edge just below the corner (last).
    const out = edgePointers([at('left', -200, -100), at('right', 9000, 300), at('up', -100, -100)], view);
    expect(out).toHaveLength(2);
    expect(out[0].ids).toEqual(['up', 'left']);
    expect(out[0].angle).toBeCloseTo((Math.atan2(-400, -500) + Math.atan2(-400, -600)) / 2, 2);
    expect(out[1].ids).toEqual(['right']);
  });

  test('output goes clockwise round the perimeter from the top-left corner, whatever the input order', () => {
    const inputs = [at('left', -5000, 300), at('bottom', 400, 9000), at('top', 400, -9000), at('right', 9000, 300)];
    const ids = (xs: EdgeInput[]) => edgePointers(xs, view).map(p => p.ids[0]);
    expect(ids(inputs)).toEqual(['top', 'right', 'bottom', 'left']);
    expect(ids([...inputs].reverse())).toEqual(['top', 'right', 'bottom', 'left']);
  });

  test('non-finite inputs are skipped; a zero-size view stays finite', () => {
    expect(edgePointers([at('a', NaN, 5), at('b', 5, Infinity)], view)).toEqual([]);
    const [q] = edgePointers([at('a', 50, 50)], { top: 0, right: 0, bottom: 0, left: 0 });
    expect(Number.isFinite(q.x) && Number.isFinite(q.y) && Number.isFinite(q.angle)).toBe(true);
  });

  test('a scratch can be reused between calls with the same results', () => {
    const scratch = createEdgeScratch();
    const inputs = [at('a', 5000, 300), at('b', -5000, 300), at('c', 400, 300)];
    const first = JSON.parse(JSON.stringify(edgePointersInto(inputs, view, {}, scratch)));
    edgePointersInto([at('z', 400, -9000)], view, {}, scratch);
    expect(edgePointersInto(inputs, view, {}, scratch)).toEqual(first);
    expect(first).toHaveLength(2);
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

describe('maxEdgeChips', () => {
  test('4 below 480 px, 6 below 800 px, otherwise 10', () => {
    expect([320, 479, 480, 799, 800, 1400].map(maxEdgeChips)).toEqual([4, 4, 6, 6, 10, 10]);
  });
});

describe('isAnchorSeen', () => {
  test('a pill is on the stage when its anchor is (the pill rides 9-31 px above it and is 60+ px wide; a roof on the stage counts even when its pill is clipped)', () => {
    expect(isAnchorSeen(400, 300, false, 800, 600)).toBe(true);
    expect(isAnchorSeen(-30, 300, false, 800, 600)).toBe(true);
    expect(isAnchorSeen(-31, 300, false, 800, 600)).toBe(false);
    expect(isAnchorSeen(830, 300, false, 800, 600)).toBe(true);
    expect(isAnchorSeen(831, 300, false, 800, 600)).toBe(false);
    // Above the top the building is out of sight; below the bottom its pill shows up to 31 px.
    expect(isAnchorSeen(400, -1, false, 800, 600)).toBe(false);
    expect(isAnchorSeen(400, 0, false, 800, 600)).toBe(true); // the roof is on the stage even when the pill is clipped
    expect(isAnchorSeen(400, 5, false, 800, 600)).toBe(true);
    expect(isAnchorSeen(400, 630, false, 800, 600)).toBe(true);
    expect(isAnchorSeen(400, 632, false, 800, 600)).toBe(false);
    expect(isAnchorSeen(400, 300, true, 800, 600)).toBe(false);
  });
});

describe('no building without a pill or a pointer', () => {
  test.each([
    [375, 667],
    [800, 600],
    [1400, 900],
  ])('on a %i x %i stage every anchor that is not seen gets exactly one pointer holding its id', (w, h) => {
    // The view the component uses: the stage minus the strip at the bottom for the key and the reset button.
    const stageView = { top: 0, right: w, bottom: h - 76, left: 0 };
    for (let x = -400; x <= w + 400; x += 17) {
      for (let y = -400; y <= h + 400; y += 13) {
        for (const behind of [false, true]) {
          if (isAnchorSeen(x, y, behind, w, h)) continue;
          const out = edgePointers([at('b', x, y, behind)], stageView);
          expect(out.filter(p => p.ids.includes('b')), `${x},${y} behind=${behind}`).toHaveLength(1);
        }
      }
    }
  });
});
