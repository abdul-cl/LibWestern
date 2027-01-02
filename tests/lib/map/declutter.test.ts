import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { type Box, createAnchorStore, LABEL_DOT_PX, LABEL_STEM_PX } from '@/lib/map/anchors';
import { createDeclutterer, createDeclutterScratch, declutter, declutterInto, type LabelBox, type LabelForm } from '@/lib/map/declutter';

const stage = { width: 800, height: 600 };

/** A label with a 100 x 24 plate in the middle of the stage. */
const label = (over: Partial<LabelBox> = {}): LabelBox => ({ x: 400, y: 300, w: 100, h: 24, open: false, focused: false, chance: 50, seats: 100, form: 'full', ...over });

/** Where a label's plate and dot are drawn: both stand on the stem, centred over the anchor. */
const plate = (l: LabelBox): Box => ({ left: l.x - l.w / 2, right: l.x + l.w / 2, top: l.y - LABEL_STEM_PX - l.h, bottom: l.y - LABEL_STEM_PX });
const dot = (l: LabelBox): Box => ({ left: l.x - LABEL_DOT_PX / 2, right: l.x + LABEL_DOT_PX / 2, top: l.y - LABEL_STEM_PX - LABEL_DOT_PX, bottom: l.y - LABEL_STEM_PX });
const overlap = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

function random(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
}

/** Up to 25 labels crowded together, in whatever forms they had before. */
function crowd(next: () => number): LabelBox[] {
  const forms: LabelForm[] = ['full', 'dot', 'hidden'];
  return Array.from({ length: 1 + Math.floor(next() * 25) }, (_, i) =>
    label({
      x: 100 + next() * 500,
      y: 100 + next() * 300,
      w: 54 + next() * 90,
      open: i === 0 && next() < 0.3,
      focused: next() < 0.1,
      chance: next() < 0.2 ? -1 : Math.floor(next() * 101),
      seats: Math.floor(next() * 900),
      form: forms[Math.floor(next() * 3)],
    }),
  );
}

describe('declutter: who opens', () => {
  test('labels with room for each other are all full', () => {
    expect(declutter([label({ x: 200 }), label({ x: 400 }), label({ x: 400, y: 400 })], stage)).toEqual(['full', 'full', 'full']);
  });

  test('of two that overlap, the better seat chance stays full, whichever comes first', () => {
    const [good, poor] = [label({ x: 400, chance: 80 }), label({ x: 470, chance: 40 })];
    expect(declutter([good, poor], stage)).toEqual(['full', 'dot']);
    expect(declutter([poor, good], stage)).toEqual(['dot', 'full']);
  });

  test.each<[string, Partial<LabelBox>, Partial<LabelBox>]>([
    ['the open building beats the one with the focus', { open: true, chance: 0, seats: 1 }, { focused: true, chance: 100, seats: 900 }],
    ['the one with the focus beats a better chance', { focused: true, chance: 0, seats: 1 }, { chance: 100, seats: 900 }],
    ['a better chance beats a larger building', { chance: 51, seats: 1 }, { chance: 50, seats: 900 }],
    ['even 0% beats having no estimate', { chance: 0, seats: 1 }, { chance: -1, seats: 900 }],
    ['at the same chance the larger building wins', { seats: 101 }, { seats: 100 }],
  ])('%s', (_, winner, loser) => {
    const a = label({ x: 400, ...winner });
    const b = label({ x: 470, ...loser });
    expect(declutter([a, b], stage)).toEqual(['full', 'dot']);
    expect(declutter([b, a], stage)).toEqual(['dot', 'full']);
  });

  test('a full tie goes to the first given, so it never alternates', () => {
    expect(declutter([label({ x: 400 }), label({ x: 470 })], stage)).toEqual(['full', 'dot']);
  });

  test('a label that shrank makes room for the next', () => {
    // b loses to a, so c, which only b was in the way of, stays full.
    const labels = [label({ x: 300, chance: 90 }), label({ x: 370, chance: 60 }), label({ x: 450, chance: 30 })];
    expect(declutter(labels, stage)).toEqual(['full', 'dot', 'full']);
  });

  test('a label with nothing but its dot to show is a dot, even when open', () => {
    expect(declutter([label({ w: 0 }), label({ x: 200, w: 0, open: true })], stage)).toEqual(['dot', 'dot']);
  });
});

describe('declutter: how close is too close', () => {
  test('plates keep 4px apart, side by side and one above the other', () => {
    const next = (over: Partial<LabelBox>) => declutter([label({ chance: 80 }), label(over)], stage)[1];
    expect([next({ x: 504 }), next({ x: 503 })]).toEqual(['full', 'dot']);
    expect([next({ y: 328 }), next({ y: 327 })]).toEqual(['full', 'dot']);
  });

  test('a less important plate keeps the same distance from a more important dot', () => {
    // The open label holds the second one down to its dot, whose right edge is at 466.
    const third = (x: number) => declutter([label({ open: true }), label({ x: 460, chance: 90 }), label({ x, chance: 10 })], stage);
    expect(third(520)).toEqual(['full', 'dot', 'full']);
    expect(third(519)).toEqual(['full', 'dot', 'dot']);
  });

  test('a label that shrank needs 10px more before it opens again', () => {
    const next = (x: number, form: LabelForm) => declutter([label({ chance: 80 }), label({ x, form })], stage)[1];
    expect([next(513, 'dot'), next(514, 'dot')]).toEqual(['dot', 'full']);
    expect(next(504, 'full')).toBe('full');
  });

  test('so it does not flicker while the map sways round the limit', () => {
    const labels = [label({ chance: 80 }), label({ x: 510 })];
    const seen: LabelForm[] = [];
    for (let i = 0; i < 40; i++) {
      labels[1].x = 504 + 4 * Math.sin(i); // between 0 and 8px of room
      labels[1].form = declutter(labels, stage)[1];
      if (seen[seen.length - 1] !== labels[1].form) seen.push(labels[1].form);
    }
    expect(seen).toEqual(['full', 'dot']);
  });

  test('on a map that stands still, it opens wherever there is room', () => {
    const next = (x: number, form: LabelForm) => declutter([label({ chance: 80 }), label({ x, form })], { ...stage, still: true })[1];
    expect([next(503, 'dot'), next(504, 'dot')]).toEqual(['dot', 'full']);
    expect([next(503, 'full'), next(504, 'full')]).toEqual(['dot', 'full']);
  });
});

describe('declutter: nothing is ever half hidden', () => {
  test('a dot under a more important plate is not drawn', () => {
    const next = (x: number, form: LabelForm = 'dot') => declutter([label({ chance: 80 }), label({ x, form })], stage)[1];
    expect(next(430)).toBe('hidden'); // the plate ends at 450
    expect(next(455)).toBe('hidden'); // half of the dot would stick out
    expect(next(456)).toBe('dot');
    // Once hidden it comes back when well clear, not at the first pixel.
    expect([next(465, 'hidden'), next(466, 'hidden')]).toEqual(['hidden', 'dot']);
  });

  test('a plate that the edge of the map would cut is a dot', () => {
    const form = (over: Partial<LabelBox>) => declutter([label(over)], stage)[0];
    expect([form({ x: 50 }), form({ x: 49 })]).toEqual(['full', 'dot']);
    expect([form({ x: 750 }), form({ x: 751 })]).toEqual(['full', 'dot']);
    expect([form({ y: 33 }), form({ y: 32 })]).toEqual(['full', 'dot']);
    expect([form({ y: 609 }), form({ y: 610 })]).toEqual(['full', 'dot']);
    expect([form({ x: 59, form: 'dot' }), form({ x: 60, form: 'dot' })]).toEqual(['dot', 'full']);
  });

  test('the open label stays full at the edge: collapsing it would pull it from under a resting pointer', () => {
    expect(declutter([label({ x: 5, y: 10, open: true })], stage)).toEqual(['full']);
  });

  test('labels keep clear of the edge pointers', () => {
    const chips = [{ left: 22, top: 270, right: 120, bottom: 294 }];
    const form = (over: Partial<LabelBox>) => declutter([label(over)], { ...stage, chips })[0];
    expect([form({ x: 174 }), form({ x: 173 })]).toEqual(['full', 'dot']);
    expect(form({ x: 110 })).toBe('hidden'); // its dot would sit on the pointer
    expect(form({ x: 110, open: true })).toBe('full');
  });
});

describe('declutter: on phones, where dots always stay', () => {
  const phone = { ...stage, keepDots: true };

  test('a plate does not open over another dot, however good its chance', () => {
    const labels = [label({ w: 54, chance: 80 }), label({ x: 420, w: 54, chance: 40 })];
    expect(declutter(labels, stage)).toEqual(['full', 'hidden']);
    expect(declutter(labels, phone)).toEqual(['dot', 'dot']);
  });

  test('only the open label does', () => {
    expect(declutter([label({ w: 120, open: true }), label({ x: 440, w: 54, chance: 90 })], phone)).toEqual(['full', 'hidden']);
  });

  test('an edge pointer takes the plate of a label, never its dot', () => {
    const chips = [{ left: 380, top: 270, right: 420, bottom: 294 }];
    expect(declutter([label({ w: 54 })], { ...phone, chips })).toEqual(['dot']);
  });

  test('otherwise nothing changes', () => {
    expect(declutter([label({ w: 54, chance: 80 }), label({ x: 440, w: 54, chance: 40 })], phone)).toEqual(['full', 'dot']);
  });
});

describe('declutter: any crowd', () => {
  const chips: Box[] = [{ left: 90, top: 90, right: 190, bottom: 114 }, { left: 500, top: 380, right: 560, bottom: 404 }];

  test.each([false, true])('no label covers another, a pointer or the edge (phone rules: %s)', keepDots => {
    const next = random(7);
    for (let k = 0; k < 600; k++) {
      const labels = crowd(next);
      const forms = declutter(labels, { width: 640, height: 420, chips, keepDots });
      labels.forEach((l, i) => {
        if (forms[i] === 'full' && !l.open) {
          const p = plate(l);
          expect(p.left >= 0 && p.right <= 640 && p.top >= 0 && p.bottom <= 420, `#${k} label ${i} is cut`).toBe(true);
        }
        if (forms[i] === 'hidden' || l.open) return;
        const mine = forms[i] === 'full' ? plate(l) : dot(l);
        if (forms[i] === 'full' || !keepDots) for (const chip of chips) expect(overlap(mine, chip), `#${k} label ${i} is on a pointer`).toBe(false);
        labels.forEach((other, j) => {
          if (j === i || forms[j] === 'hidden' || (forms[i] === 'dot' && forms[j] === 'dot')) return;
          expect(overlap(mine, forms[j] === 'full' ? plate(other) : dot(other)), `#${k} labels ${i} and ${j}`).toBe(false);
        });
      });
    }
  });

  test('on phones only the open label hides a dot', () => {
    const next = random(19);
    for (let k = 0; k < 600; k++) {
      const labels = crowd(next).map(l => ({ ...l, form: 'dot' as const }));
      const forms = declutter(labels, { width: 640, height: 420, chips, keepDots: true });
      labels.forEach((l, i) => {
        if (forms[i] !== 'hidden') return;
        expect(labels.some(o => o.open && overlap(dot(l), plate(o))), `#${k} label ${i}`).toBe(true);
      });
    }
  });

  test('it settles at once: the same map gives the same labels again', () => {
    const next = random(3);
    for (let k = 0; k < 600; k++) {
      const labels = crowd(next);
      const opts = { width: 640, height: 420, chips, keepDots: k % 2 === 0 };
      const forms = declutter(labels, opts);
      expect(declutter(labels.map((l, i) => ({ ...l, form: forms[i] })), opts), `#${k}`).toEqual(forms);
    }
  });

  test('on a map that stands still, the same view has the same labels, whatever they were before', () => {
    const next = random(29);
    for (let k = 0; k < 600; k++) {
      const labels = crowd(next);
      const opts = { width: 640, height: 420, chips, keepDots: k % 2 === 0, still: true };
      expect(declutter(labels, opts), `#${k}`).toEqual(declutter(labels.map(l => ({ ...l, form: 'full' as const })), opts));
    }
  });

  test('the order the labels come in makes no difference', () => {
    const next = random(11);
    for (let k = 0; k < 200; k++) {
      const labels = crowd(next).map((l, i) => ({ ...l, seats: i })); // no exact ties
      const forms = declutter(labels, stage);
      expect([...declutter([...labels].reverse(), stage)].reverse(), `#${k}`).toEqual(forms);
    }
  });

  test('the best label with nothing in its way is always full', () => {
    const next = random(23);
    for (let k = 0; k < 300; k++) {
      const labels = crowd(next).map(l => ({ ...l, open: false, focused: false, form: 'full' as const }));
      const best = labels.reduce((a, b) => (b.chance > a.chance || (b.chance === a.chance && b.seats > a.seats) ? b : a));
      expect(declutter(labels, stage)[labels.indexOf(best)], `#${k}`).toBe('full');
    }
  });

  test('it leaves its input alone, and a scratch can be used again', () => {
    const labels = [label({ chance: 80 }), label({ x: 470 })];
    const copy = structuredClone(labels);
    const scratch = createDeclutterScratch();
    const first = [...declutterInto(labels, stage, scratch)];
    expect(labels).toEqual(copy);
    expect(declutterInto([label()], stage, scratch)).toEqual(['full']);
    expect(declutterInto(labels, stage, scratch)).toEqual(first);
    expect(declutterInto([], stage, scratch)).toEqual([]);
  });
});

describe('createDeclutterer', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  /** A stand-in for a label's pin that records what is written to it. */
  function pin() {
    const writes: string[] = [];
    const el = { dataset: new Proxy({} as DOMStringMap, { set: (o, key, value) => (writes.push(`${String(key)}=${value}`), Reflect.set(o, key, value)) }) };
    return { el: el as unknown as HTMLElement, writes };
  }

  /** Labels by id at the given anchors, all with 100 x 24 plates. */
  function setup(at: Record<string, [number, number]>, over: Record<string, Partial<LabelBox>> = {}) {
    const anchors = createAnchorStore();
    const pins = new Map<string, HTMLElement>();
    const boxes = new Map<HTMLElement, LabelBox>();
    const writes: Record<string, string[]> = {};
    for (const [id, [x, y]] of Object.entries(at)) {
      const p = pin();
      pins.set(id, p.el);
      writes[id] = p.writes;
      boxes.set(p.el, label(over[id]));
      anchors.setAnchor(id, { x, y, behind: false });
    }
    const move = (id: string, x: number, y: number, behind = false) => anchors.setAnchor(id, { x, y, behind });
    const labels = createDeclutterer(el => boxes.get(el));
    const update = (keepDots = false) => labels.update(pins, anchors, 800, 600, keepDots);
    return { labels, anchors, pins, boxes, writes, move, update, box: (id: string) => boxes.get(pins.get(id) as HTMLElement) as LabelBox };
  }

  test('writes a form only when it changes', () => {
    const { writes, move, update } = setup({ good: [400, 300], poor: [470, 300] }, { good: { chance: 80 } });
    update();
    update();
    expect(writes).toEqual({ good: [], poor: ['form=dot'] }); // a label starts out full, so staying full writes nothing
    move('poor', 700, 300);
    update();
    update();
    expect(writes).toEqual({ good: [], poor: ['form=dot', 'form=full'] });
  });

  test('a label that shrank as the map moved opens once the map stands still, if there is room', () => {
    const { writes, move, update } = setup({ good: [400, 300], poor: [470, 300] }, { good: { chance: 80 } });
    update();
    for (const x of [500, 503, 506, 508]) {
      move('poor', x, 300);
      update();
      vi.advanceTimersByTime(100); // still on its way
    }
    expect(writes.poor).toEqual(['form=dot']);
    vi.advanceTimersByTime(200);
    expect(writes.poor).toEqual(['form=dot', 'form=full']);
    update();
    vi.runAllTimers();
    expect(writes.poor).toEqual(['form=dot', 'form=full']);
  });

  test('at once, when told that nothing can flicker', () => {
    const { labels, writes, move, update } = setup({ good: [400, 300], poor: [470, 300] }, { good: { chance: 80 } });
    update();
    move('poor', 506, 300);
    update();
    labels.settle();
    expect(writes.poor).toEqual(['form=dot', 'form=full']);
  });

  test('a map that is gone leaves its labels alone', () => {
    const { labels, writes, move, update } = setup({ good: [400, 300], poor: [470, 300] }, { good: { chance: 80 } });
    update();
    move('poor', 506, 300);
    update();
    labels.stop();
    vi.runAllTimers();
    expect(writes.poor).toEqual(['form=dot']);
  });

  test('takes what ranks a label from its box, as it is now', () => {
    const { writes, update, box } = setup({ a: [400, 300], b: [470, 300] }, { a: { chance: 80 } });
    update();
    box('b').focused = true;
    update();
    expect(writes).toEqual({ a: ['form=dot'], b: ['form=dot', 'form=full'] });
  });

  test('a label off the stage takes no room and is left as it was', () => {
    const { writes, move, update } = setup({ good: [-10, 300], poor: [60, 300] }, { good: { chance: 80 } });
    update();
    expect(writes).toEqual({ good: [], poor: [] });
    move('good', 400, 300, true); // behind the camera
    move('poor', 400, 300);
    update();
    expect(writes).toEqual({ good: [], poor: [] });
  });

  test('a label that is not laid out yet is left alone', () => {
    const { writes, boxes, pins, update } = setup({ good: [400, 300], poor: [470, 300] }, { good: { chance: 80 } });
    boxes.delete(pins.get('good') as HTMLElement);
    update();
    expect(writes).toEqual({ good: [], poor: [] });
  });

  test('keeps clear of the edge pointers in the anchor store', () => {
    const { anchors, writes, update } = setup({ a: [160, 300] });
    anchors.setRim([{ left: 22, top: 270, right: 120, bottom: 294 }], Infinity);
    update();
    expect(writes).toEqual({ a: ['form=dot'] });
  });

  test("a phone's sheet is the edge of the map: it cuts no plate, and labels under it take no room", () => {
    const { anchors, writes, update } = setup({ above: [100, 300], edge: [250, 340], under: [100, 330 + 40] }, { above: { chance: 10 }, under: { chance: 90 } });
    anchors.setRim([], 330);
    update();
    expect(writes).toEqual({ above: [], edge: ['form=dot'], under: [] });
  });

  test('phone rules keep every dot', () => {
    const { writes, update } = setup({ a: [400, 300], b: [430, 300] }, { a: { chance: 80 } });
    update(true);
    expect(writes).toEqual({ a: ['form=dot'], b: ['form=dot'] });
  });
});
