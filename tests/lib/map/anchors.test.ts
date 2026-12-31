import { afterEach, describe, expect, test, vi } from 'vitest';
import { type Anchor, ANCHOR_RISE, anchorFromNdc, anchorHeight, createAnchorStore, isAnchorSeen, onPixel } from '@/lib/map/anchors';

const a = (x: number, y: number, behind = false): Anchor => ({ x, y, behind });

describe('anchor store', () => {
  test('setAnchor reports a change: first sight, any real move, or a flag flip', () => {
    const store = createAnchorStore();
    expect(store.setAnchor('weldon', a(10, 20))).toBe(true);
    expect(store.setAnchor('weldon', a(10, 20))).toBe(false);
    expect(store.setAnchor('weldon', a(10 + 1e-9, 20 - 1e-9))).toBe(false); // float noise from a still camera
    expect(store.setAnchor('weldon', a(10.05, 20))).toBe(true);
    expect(store.setAnchor('weldon', a(10.05, 20.05))).toBe(true);
    expect(store.setAnchor('weldon', a(10.05, 20.05, true))).toBe(true);
    expect(store.setAnchor('taylor', a(10.05, 20.05, true))).toBe(true); // per building
  });

  test('an anchor that drifts to a stop ends where the building is', () => {
    // The tail of the camera's damping: every step is smaller than the last, and well under a tenth of a pixel.
    const store = createAnchorStore();
    let x = 100;
    for (let step = 0.09; step > 1e-4; step *= 0.92) store.setAnchor('weldon', a((x += step), 50));
    expect(Math.abs((store.getAnchor('weldon')?.x ?? 0) - x)).toBeLessThan(0.002);
  });

  test('getAnchor returns a copy of the last change, not the object passed in', () => {
    const store = createAnchorStore();
    expect(store.getAnchor('weldon')).toBeUndefined();
    const scratch = a(10, 20);
    store.setAnchor('weldon', scratch);
    scratch.x = 500;
    expect(store.getAnchor('weldon')).toEqual(a(10, 20));
  });

  test("knows the open building's box, for that building only, and tells of a change to it as of any other", () => {
    const store = createAnchorStore();
    const heard = vi.fn();
    store.subscribe(heard);
    const box = { left: 1, top: 2, right: 3, bottom: 4 };
    const put = (id: string, next: typeof box | null) => {
      store.setFrame(id, next);
      store.flush();
      return heard.mock.calls.length;
    };
    expect(store.frameOf('weldon')).toBeNull();
    expect(put('weldon', box)).toBe(1);
    expect(store.frameOf('weldon')).toEqual(box);
    expect(store.frameOf('ucc')).toBeNull();
    expect(put('weldon', { ...box, left: 1 + 1e-5 })).toBe(1);
    box.right = 9;
    expect(store.frameOf('weldon')).toMatchObject({ right: 3 });
    expect(put('weldon', box)).toBe(2);
    expect(put('ucc', box)).toBe(3);
    expect(put('ucc', null)).toBe(4);
    expect(store.frameOf('ucc')).toBeNull();
    expect(put('ucc', null)).toBe(4);
  });

  test('carries what the edge pointers leave over to the labels', () => {
    const store = createAnchorStore();
    expect(store.rim()).toEqual({ chips: [], bottom: Infinity });
    const chips = [{ left: 22, top: 40, right: 100, bottom: 64 }];
    store.setRim(chips, 333);
    expect(store.rim()).toEqual({ chips, bottom: 333 });
  });

  test('announces a rim laid out between frames, but not during a flush, which the anchor loop follows up itself', () => {
    const store = createAnchorStore();
    const heard = vi.fn();
    const stop = store.onRim(heard);
    store.subscribe(() => store.setRim([], 333));
    store.setAnchor('weldon', a(1, 1));
    store.flush();
    expect(heard).not.toHaveBeenCalled();
    store.setRim([], 500); // the sheet moved, say
    expect(heard).toHaveBeenCalledTimes(1);
    stop();
    store.setRim([], 333);
    expect(heard).toHaveBeenCalledTimes(1);
  });

  test('a subscriber that throws does not silence the rim afterwards', () => {
    const store = createAnchorStore();
    const heard = vi.fn();
    store.onRim(heard);
    store.subscribe(() => {
      throw new Error('popup');
    });
    store.setAnchor('weldon', a(1, 1));
    expect(() => store.flush()).toThrow('popup');
    store.setRim([], 333);
    expect(heard).toHaveBeenCalledTimes(1);
  });

  test('forEach visits every recorded anchor with its id', () => {
    const store = createAnchorStore();
    store.setAnchor('weldon', a(1, 2));
    store.setAnchor('taylor', a(3, 4, true));
    const seen: Array<[string, Anchor]> = [];
    store.forEach((id, anchor) => seen.push([id, { ...anchor }]));
    expect(seen).toEqual([
      ['weldon', a(1, 2)],
      ['taylor', a(3, 4, true)],
    ]);
  });

  test('subscribers hear once per flush, and only when something changed since the last one', () => {
    const store = createAnchorStore();
    const fn = vi.fn();
    store.subscribe(fn);
    store.flush();
    expect(fn).not.toHaveBeenCalled();
    store.setAnchor('weldon', a(1, 1));
    store.setAnchor('taylor', a(2, 2));
    store.flush();
    expect(fn).toHaveBeenCalledTimes(1);
    store.setAnchor('weldon', a(1, 1));
    store.flush();
    expect(fn).toHaveBeenCalledTimes(1);
    store.setAnchor('weldon', a(5, 1));
    store.flush();
    store.flush();
    expect(fn).toHaveBeenCalledTimes(2);
  });

  test('unsubscribe stops calls, also when done during a flush', () => {
    const store = createAnchorStore();
    const second = vi.fn();
    const unsubscribeFirst = store.subscribe(() => unsubscribeFirst());
    const first = vi.fn();
    store.subscribe(first);
    const unsubscribeSecond = store.subscribe(second);
    store.setAnchor('weldon', a(1, 1));
    store.flush();
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    unsubscribeSecond();
    store.setAnchor('weldon', a(9, 9));
    store.flush();
    expect(first).toHaveBeenCalledTimes(2);
    expect(second).toHaveBeenCalledTimes(1);
  });
});

describe('anchorFromNdc', () => {
  test('maps normalized device coordinates (y up) to stage pixels (y down)', () => {
    expect(anchorFromNdc(0, 0, false, 800, 600, a(0, 0))).toEqual(a(400, 300));
    expect(anchorFromNdc(-1, 1, false, 800, 600, a(0, 0))).toEqual(a(0, 0));
    expect(anchorFromNdc(1, -1, false, 800, 600, a(0, 0))).toEqual(a(800, 600));
    expect(anchorFromNdc(0.5, 0.5, false, 800, 600, a(0, 0))).toEqual(a(600, 150));
  });

  test('fills and returns `out`', () => {
    const out = a(0, 0);
    expect(anchorFromNdc(0, 0, false, 800, 600, out)).toBe(out);
  });

  test('goes on past the edges of the stage, and says when the point is behind the camera', () => {
    expect(anchorFromNdc(1.2, 0, false, 800, 600, a(0, 0))).toEqual(a(880, 300));
    expect(anchorFromNdc(0, -1.5, false, 800, 600, a(0, 0))).toEqual(a(400, 750));
    expect(anchorFromNdc(0, 0, true, 800, 600, a(0, 0))).toEqual(a(400, 300, true));
  });

  test('a point near the camera plane stays finite and keeps its direction', () => {
    const far = anchorFromNdc(4e6, -2e6, true, 800, 600, a(0, 0));
    expect(Number.isFinite(far.x) && Number.isFinite(far.y)).toBe(true);
    expect((far.x - 400) / (far.y - 300)).toBeCloseTo(4e6 / 2e6 / (600 / 800), 6);
    const inf = anchorFromNdc(-Infinity, 0, true, 800, 600, a(0, 0));
    expect(inf.x).toBeLessThan(-10_000);
    expect(inf.y).toBe(300);
    const nan = anchorFromNdc(NaN, 0, true, 800, 600, a(0, 0));
    expect(nan).toEqual(a(400, 300, true));
  });
});

describe('isAnchorSeen', () => {
  const seen = (x: number, y: number, behind = false) => isAnchorSeen({ x, y, behind }, 800, 600);

  test('a building whose anchor is on the stage needs no pointer', () => {
    expect([seen(0, 0), seen(400, 300), seen(800, 600)]).toEqual([true, true, true]);
  });

  test('off either side or the top it does: at its smallest, its label is a dot right above the anchor', () => {
    expect([seen(-1, 300), seen(801, 300), seen(400, -1)]).toEqual([false, false, false]);
  });

  test('just below the bottom edge its label still shows', () => {
    expect(seen(400, 615)).toBe(true);
    expect(seen(400, 616)).toBe(false);
  });

  test('behind the camera it is never seen', () => expect(seen(400, 300, true)).toBe(false));
});

describe('onPixel', () => {
  afterEach(() => vi.unstubAllGlobals());

  test('rounds to whole pixels, or to device pixels on a denser screen', () => {
    expect(onPixel(10.4)).toBe(10);
    vi.stubGlobal('devicePixelRatio', 2);
    expect(onPixel(10.4)).toBe(10.5);
    vi.stubGlobal('devicePixelRatio', 1.25);
    expect(onPixel(10.5)).toBeCloseTo(10.4);
  });
});

describe('anchorHeight', () => {
  test('the top of the floor stack plus the rise, following the stack as it opens', () => {
    expect(ANCHOR_RISE).toBe(4);
    expect(anchorHeight(10.5, 1, 0)).toBe(14.5);
    expect(anchorHeight(10.5, 1, 1)).toBe(14.5);
    expect(anchorHeight(10.5, 5, 0)).toBe(14.5);
    expect(anchorHeight(10.5, 5, 1)).toBe(38.5); // four 6 m gaps
    expect(anchorHeight(10.5, 5, 0.5)).toBe(26.5);
  });
});
