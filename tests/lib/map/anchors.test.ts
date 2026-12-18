import { describe, expect, test, vi } from 'vitest';
import { type Anchor, ANCHOR_RISE, anchorFromNdc, anchorHeight, createAnchorStore } from '@/lib/map/anchors';

const a = (x: number, y: number, onScreen = true, behind = false): Anchor => ({ x, y, onScreen, behind });

describe('anchor store', () => {
  test('setAnchor reports a change: first sight, a move of more than 0.1 px, or a flag flip', () => {
    const store = createAnchorStore();
    expect(store.setAnchor('weldon', a(10, 20))).toBe(true);
    expect(store.setAnchor('weldon', a(10, 20))).toBe(false);
    expect(store.setAnchor('weldon', a(10.05, 19.95))).toBe(false); // sub-pixel wobble
    expect(store.setAnchor('weldon', a(10, 20.5))).toBe(true);
    expect(store.setAnchor('weldon', a(10, 20.5, false))).toBe(true);
    expect(store.setAnchor('weldon', a(10, 20.5, false, true))).toBe(true);
    expect(store.setAnchor('taylor', a(10, 20.5, false, true))).toBe(true); // per building
  });

  test('getAnchor returns a copy of the last change, not the object passed in', () => {
    const store = createAnchorStore();
    expect(store.getAnchor('weldon')).toBeUndefined();
    const scratch = a(10, 20);
    store.setAnchor('weldon', scratch);
    scratch.x = 500;
    expect(store.getAnchor('weldon')).toEqual(a(10, 20));
    store.setAnchor('weldon', a(10.05, 20));
    expect(store.getAnchor('weldon')).toEqual(a(10, 20)); // a wobble below the threshold is not recorded
  });

  test('forEach visits every recorded anchor with its id', () => {
    const store = createAnchorStore();
    store.setAnchor('weldon', a(1, 2));
    store.setAnchor('taylor', a(3, 4, false, true));
    const seen: Array<[string, Anchor]> = [];
    store.forEach((id, anchor) => seen.push([id, { ...anchor }]));
    expect(seen).toEqual([
      ['weldon', a(1, 2)],
      ['taylor', a(3, 4, false, true)],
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

  test('outside the stage, or behind the camera, is off screen', () => {
    expect(anchorFromNdc(1.2, 0, false, 800, 600, a(0, 0))).toEqual(a(880, 300, false));
    expect(anchorFromNdc(0, -1.5, false, 800, 600, a(0, 0))).toEqual(a(400, 750, false));
    expect(anchorFromNdc(0, 0, true, 800, 600, a(0, 0))).toEqual(a(400, 300, false, true));
  });

  test('a point near the camera plane stays finite and keeps its direction', () => {
    const far = anchorFromNdc(4e6, -2e6, true, 800, 600, a(0, 0));
    expect(Number.isFinite(far.x) && Number.isFinite(far.y)).toBe(true);
    expect((far.x - 400) / (far.y - 300)).toBeCloseTo(4e6 / 2e6 / (600 / 800), 6);
    const inf = anchorFromNdc(-Infinity, 0, true, 800, 600, a(0, 0));
    expect(inf.x).toBeLessThan(-10_000);
    expect(inf.y).toBe(300);
    const nan = anchorFromNdc(NaN, 0, true, 800, 600, a(0, 0));
    expect(nan).toEqual(a(400, 300, false, true));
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
