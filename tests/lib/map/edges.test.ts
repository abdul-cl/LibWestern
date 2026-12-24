import { describe, expect, test } from 'vitest';
import { type Box, isAnchorSeen, LABEL_DOT_PX, LABEL_STEM_PX } from '@/lib/map/anchors';
import { type EdgeInput, type EdgePointer, createEdgeScratch, edgePointers, edgePointersInto, maxEdgeChips } from '@/lib/map/edges';

const view = { top: 0, right: 800, bottom: 600, left: 0 };
const at = (id: string, x: number, y: number, behind = false): EdgeInput => ({ id, x, y, behind });

/** The dot of a label whose building is at (x, y) on the map. */
const dotAt = (x: number, y: number): Box => ({ left: x - LABEL_DOT_PX / 2, right: x + LABEL_DOT_PX / 2, top: y - LABEL_STEM_PX - LABEL_DOT_PX, bottom: y - LABEL_STEM_PX });
const boxOf = (p: Box) => [p.left, p.top, p.right, p.bottom].map(Math.round);

const overlap = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
/** The pairs of chips that cover one another. */
const clashes = (chips: readonly EdgePointer[]) =>
  chips.flatMap((a, i) => chips.slice(i + 1).flatMap(b => (overlap(a, b) ? [`${a.ids.join('+')} / ${b.ids.join('+')}`] : [])));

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

  test('pointers further apart than a chip stay separate', () => {
    expect(edgePointers([at('a', 5000, -4000), at('b', 5000, 4600)], view)).toHaveLength(2);
  });

  test('merging is by chip size: wide apart along a rim edge, tight across it', () => {
    // Top edge: pointers 100 px apart merge (a chip is about 104 px wide), 150 px apart do not.
    const top = (dx: number) => at(`t${dx}`, 400 + dx, -9000);
    expect(edgePointers([top(-1672), top(1672)], view)).toHaveLength(1);
    expect(edgePointers([top(-2500), top(2500)], view)).toHaveLength(2);
    // Right edge: pointers 25 px apart merge (a chip is 24 px tall, plus a gap), 40 px apart do not.
    const right = (y: number) => at(`r${y}`, 900, y);
    expect(edgePointers([right(200), right(233.1)], view)).toHaveLength(1);
    expect(edgePointers([right(200), right(253)], view)).toHaveLength(2);
  });

  test('a short name takes less room along the top than a long one', () => {
    const pair = (width: number) => [{ ...at('a', -1272, -9000), width }, { ...at('b', 2072, -9000), width }]; // about 100 px apart
    expect(edgePointers(pair(70), view)).toHaveLength(2);
    expect(edgePointers(pair(130), view)).toHaveLength(1);
  });

  test('on a touch screen chips keep a finger (44 px) apart', () => {
    const pair = [at('a', 900, 200), at('b', 900, 253)]; // 40 px apart on the right edge
    expect(edgePointers(pair, view)).toHaveLength(2);
    expect(edgePointers(pair, view, { tap: 44 })).toHaveLength(1);
  });

  test('a merged chip never lands on its neighbour', () => {
    const cases: Array<[EdgeInput[], number, number]> = [
      [[at('a', -470, 2120), at('b', -30, 2260), at('c', -720, 1990)], 700, 600],
      [[at('a', 610, -1630), at('b', 1080, -1610), at('c', 1170, -1590), at('d', 1330, -1540)], 1440, 724],
      [[at('a', 2150, 560), at('b', 2180, 350), at('c', 2130, 650), at('d', -1050, -1430), at('e', 2090, 780)], 390, 277],
    ];
    for (const [inputs, right, bottom] of cases) expect(clashes(edgePointers(inputs, { top: 0, right, bottom, left: 0 }))).toEqual([]);
  });

  test('in a very short view the top and bottom rims are one: chips there merge instead of overlapping', () => {
    const short = { top: 0, right: 740, bottom: 64, left: 0 };
    const [p, ...rest] = edgePointers([at('up', 370, -900), at('down', 380, 900)], short);
    expect(rest).toEqual([]);
    expect([...p.ids].sort()).toEqual(['down', 'up']);
    expect(edgePointers([at('up', 370, -900), at('down', 380, 900)], { ...short, bottom: 200 })).toHaveLength(2);
  });

  test('chips never overlap, whatever is out of view and however small the view', () => {
    let seed = 41;
    const random = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    const views: Array<[number, number, number, number]> = [[1440, 724, 10, 0], [700, 600, 6, 0], [390, 277, 4, 44], [740, 90, 6, 44], [320, 40, 4, 44]];
    for (const [right, bottom, maxChips, tap] of views) {
      for (let k = 0; k < 300; k++) {
        const inputs = Array.from({ length: 1 + Math.floor(random() * 21) }, (_, i): EdgeInput => {
          const angle = random() * 2 * Math.PI;
          const far = 800 + random() * 4000;
          return { id: `b${i}`, x: right / 2 + Math.cos(angle) * far, y: bottom / 2 + Math.sin(angle) * far, behind: random() < 0.2, width: 36 + random() * 110 };
        });
        const out = edgePointers(inputs, { top: 0, right, bottom, left: 0 }, { maxChips, tap });
        expect(clashes(out), `${right}x${bottom} #${k}`).toEqual([]);
        expect(out.length).toBeLessThanOrEqual(maxChips);
        expect(out.flatMap(p => p.ids).sort()).toEqual(inputs.map(i => i.id).sort()); // each building once
      }
    }
  });

  test('a chip lies inside the rim, its point on the side that faces it', () => {
    const [right] = edgePointers([{ ...at('a', 9000, 300), width: 90 }], view);
    expect(boxOf(right)).toEqual([778 - 90, 288, 778, 312]);
    const [top] = edgePointers([{ ...at('a', 400, -9000), width: 90 }], view);
    expect(boxOf(top)).toEqual([355, 22, 445, 46]);
  });

  test('a building marked as seen needs no pointer, even just outside the view', () => {
    expect(edgePointers([{ ...at('a', 400, 640), seen: true }], view)).toEqual([]);
  });

  test('the closest pair merges first, and a chain does not run on', () => {
    // On the right edge at y ~224, ~247, ~274: both neighbours are too close, but the merged pair is clear of the third.
    const out = edgePointers([at('a', 900, 200), at('b', 900, 230), at('c', 900, 266)], view);
    expect(out.map(p => [...p.ids].sort())).toEqual([['a', 'b'], ['c']]);
  });

  test('maxChips: the closest neighbours merge until the limit holds', () => {
    const inputs = [at('top', 400, -9000), at('right', 900, 100), at('rightB', 900, 160), at('bottom', 400, 9000), at('left', -9000, 300)];
    expect(edgePointers(inputs, view)).toHaveLength(5);
    expect(edgePointers(inputs, view, { maxChips: 4 }).map(p => p.ids.length).sort()).toEqual([1, 1, 1, 2]);
    const three = edgePointers(inputs, view, { maxChips: 3 });
    expect(three).toHaveLength(3);
    expect(three.flatMap(p => p.ids).sort()).toEqual(['bottom', 'left', 'right', 'rightB', 'top']);
    const one = edgePointers(inputs, view, { maxChips: 1 });
    expect(one).toHaveLength(1);
    expect(one[0].ids).toHaveLength(5);
    // The merged pair is the closest one.
    expect(edgePointers(inputs, view, { maxChips: 4 }).find(p => p.ids.length === 2)?.ids.sort()).toEqual(['right', 'rightB']);
  });

  test('maxChips can merge the last pointer into the first, across the top-left corner', () => {
    const inputs = [at('top', -100, -100), at('left', -200, -100), at('bottom', 400, 9000)];
    const out = edgePointers(inputs, view, { maxChips: 2 });
    expect(out).toHaveLength(2);
    expect(out.find(p => p.ids.length === 2)?.ids.sort()).toEqual(['left', 'top']);
  });

  test('a chip the cap merges across a corner sits on the rim along its mean angle, not inside the view', () => {
    // One on the top edge, one on the right edge: only the cap merges them.
    const out = edgePointers([at('up', 700, -5000), at('right', 5000, 250)], view, { maxChips: 1 });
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

  test('a scratch hands out the same objects again, also after there were fewer pointers', () => {
    const scratch = createEdgeScratch();
    const two = [at('a', 9000, 300), at('b', -9000, 300)];
    const [first, second] = edgePointersInto(two, view, {}, scratch);
    edgePointersInto(two.slice(0, 1), view, {}, scratch);
    const again = edgePointersInto(two, view, {}, scratch);
    expect(again[0]).toBe(first);
    expect(again[1]).toBe(second);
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

describe('chips hold still while the map sways', () => {
  /** Two buildings to the right whose chips are `apart` px from one another, centre to centre. */
  const pair = (apart: number) => [at('a', 9000, 300), { ...at('b', 9000, 300), y: 300 + (apart / 378) * 8600 }];
  const grouped = (apart: number, scratch: ReturnType<typeof createEdgeScratch>) => edgePointersInto(pair(apart), view, {}, scratch).length === 1;

  test('buildings that share a pointer part only when clearly apart', () => {
    const scratch = createEdgeScratch();
    expect([grouped(32, scratch), grouped(29, scratch), grouped(32, scratch), grouped(38, scratch), grouped(42, scratch), grouped(38, scratch)]).toEqual([false, true, true, true, false, false]);
  });

  test('so a trembling hand does not make them come and go', () => {
    const scratch = createEdgeScratch();
    const seen: boolean[] = [];
    for (let i = 0; i < 60; i++) {
      const now = grouped(30 + 3 * Math.sin(i), scratch);
      if (seen[seen.length - 1] !== now) seen.push(now);
    }
    expect(seen.length).toBeLessThanOrEqual(2);
  });

  test('that is forgotten once a building has been in sight', () => {
    const scratch = createEdgeScratch();
    grouped(29, scratch);
    edgePointersInto([at('a', 400, 300), at('b', 400, 300)], view, {}, scratch);
    expect(grouped(32, scratch)).toBe(false);
  });
});

describe('a chip makes way for the dot of a label on the map', () => {
  const up = { ...at('up', 400, -9000), width: 90 }; // its chip fills 355-445 x 22-46
  const right = { ...at('right', 9000, 300), width: 90 }; // its chip fills 688-778 x 288-312

  test('along the top it slides sideways, the shorter way, and still points the same way', () => {
    const [p] = edgePointers([up, at('ucc', 410, 50)], view);
    expect(boxOf(p)).toEqual([310, 22, 400, 46]); // 4px left of the dot, which starts at 404
    expect(p.angle).toBeCloseTo(-Math.PI / 2, 2);
    expect(boxOf(edgePointers([up, at('ucc', 390, 50)], view)[0])).toEqual([400, 22, 490, 46]);
  });

  test('along a side it slides up or down', () => {
    expect(boxOf(edgePointers([right, at('ucc', 730, 318)], view)[0])).toEqual([688, 269, 778, 293]);
    expect(boxOf(edgePointers([right, at('ucc', 730, 312)], view)[0])).toEqual([688, 307, 778, 331]);
  });

  test('it stays put while the dot is clear of it', () => {
    for (const [x, y] of [[400, 80], [460, 50], [400, 20]]) expect(boxOf(edgePointers([up, at('ucc', x, y)], view)[0]), `${x},${y}`).toEqual([355, 22, 445, 46]);
  });

  test('it passes over a second dot in its way', () => {
    // The shorter way, left, only leads onto another dot, so it goes right.
    const [p] = edgePointers([up, at('ucc', 410, 50), at('ssc', 340, 50)], view);
    expect(boxOf(p)).toEqual([420, 22, 510, 46]);
  });

  test('it does not slide into another chip', () => {
    const left = { ...at('left', -3600, -9000), width: 90 }; // its chip fills 253-343
    const alone = edgePointers([left], view)[0];
    const out = edgePointers([up, left, at('ucc', 410, 50)], view);
    expect(out).toHaveLength(2);
    expect(boxOf(out[0])).toEqual(boxOf(alone));
    expect(boxOf(out[1])).toEqual([420, 22, 510, 46]);
    expect(clashes(out)).toEqual([]);
  });

  test('it keeps to the side it took while the dot sways under its middle', () => {
    const scratch = createEdgeScratch();
    const lefts = (xs: number[]) => xs.map(x => Math.round(edgePointersInto([up, at('ucc', x, 50)], view, {}, scratch)[0].left));
    expect(lefts([402, 398, 402, 398])).toEqual([302, 298, 302, 298]); // it went left first, so left it stays
    expect(lefts([390, 398, 402])).toEqual([400, 408, 412]); // until right is clearly shorter; then it stays there
  });

  test('it goes back only when the dot is well clear', () => {
    const scratch = createEdgeScratch();
    const lefts = (ys: number[]) => ys.map(y => Math.round(edgePointersInto([up, at('ucc', 410, y)], view, {}, scratch)[0].left));
    // The dot's top is 21px above its anchor and the chip ends at 46, so at 71 there are the 4px it needs.
    expect(lefts([71, 70, 71, 70, 80])).toEqual([355, 310, 310, 310, 310]);
    expect(lefts([81, 71])).toEqual([355, 355]);
    // Leaving sideways it follows the dot home without a jump.
    expect(edgePointersInto([up, at('ucc', 440, 50)], view, {}, scratch)[0].left).toBeCloseTo(340, 0);
    expect(edgePointersInto([up, at('ucc', 455, 50)], view, {}, scratch)[0].left).toBeCloseTo(355, 0);
  });

  test('boxed in, it stays where it points', () => {
    const dots = Array.from({ length: 13 }, (_, i) => at(`d${i}`, 250 + 25 * i, 50));
    expect(boxOf(edgePointers([up, ...dots], view)[0])).toEqual([355, 22, 445, 46]);
  });

  test('so on any map a lone dot is never covered, and chips still never overlap', () => {
    let seed = 13;
    const random = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    for (const [right, bottom, maxChips, tap] of [[1440, 724, 10, 0], [1024, 584, 10, 0], [390, 277, 4, 44]]) {
      for (let k = 0; k < 400; k++) {
        const away = Array.from({ length: 1 + Math.floor(random() * 6) }, (_, i): EdgeInput => {
          const angle = random() * 2 * Math.PI;
          return { id: `b${i}`, x: right / 2 + Math.cos(angle) * 3000, y: bottom / 2 + Math.sin(angle) * 3000, behind: false, width: tap ? 36 : 70 + random() * 76 };
        });
        const [x, y] = [random() * right, random() * bottom];
        const out = edgePointers([...away, at('here', x, y)], { top: 0, right, bottom, left: 0 }, { maxChips, tap });
        const label = `${right}x${bottom} #${k}`;
        expect(clashes(out), label).toEqual([]);
        if (away.length === 1) expect(out.some(p => overlap(p, dotAt(x, y))), label).toBe(false);
      }
    }
  });
});

describe('maxEdgeChips', () => {
  test('4 below 480 px, 6 below 800 px, otherwise 10', () => {
    expect([320, 479, 480, 799, 800, 1400].map(maxEdgeChips)).toEqual([4, 4, 6, 6, 10, 10]);
  });
});

describe('no building without a label or a pointer', () => {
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
          if (isAnchorSeen({ x, y, behind }, w, h)) continue;
          const out = edgePointers([at('b', x, y, behind)], stageView);
          expect(out.filter(p => p.ids.includes('b')), `${x},${y} behind=${behind}`).toHaveLength(1);
        }
      }
    }
  });
});
