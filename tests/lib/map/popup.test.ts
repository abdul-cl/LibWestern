import { describe, expect, test } from 'vitest';
import {
  type Placement,
  placePopup,
  POPUP_CLOSED,
  POPUP_HEIGHT,
  POPUP_TIMING,
  type PopupEvent,
  type PopupSide,
  type PopupState,
  type PopupStep,
  popupStep,
} from '@/lib/map/popup';

const preview = (id: string, over: Partial<PopupState> = {}): PopupState => ({ mode: 'preview', id, hoverId: id, inPopup: false, ...over });
const pinned = (id: string, over: Partial<PopupState> = {}): PopupState => ({ mode: 'pinned', id, hoverId: null, inPopup: false, ...over });

const enter = (id: string): PopupEvent => ({ type: 'enterBuilding', id });
const leave: PopupEvent = { type: 'leaveBuilding' };
const enterPopup: PopupEvent = { type: 'enterPopup' };
const leavePopup: PopupEvent = { type: 'leavePopup' };
const pin = (id: string): PopupEvent => ({ type: 'pin', id });
const close: PopupEvent = { type: 'close' };
const timer = (kind: 'open' | 'switch' | 'close', id: string | null): PopupEvent => ({ type: 'timer', kind, id });

type Pending = PopupStep['schedule'];

/**
 * Feeds events through popupStep with one pending timer, as the popup machine does: a step that cancels timers drops it,
 * a new schedule replaces it, and 'fire' runs it now.
 */
function run(start: PopupState, events: Array<PopupEvent | 'fire'>): { state: PopupState; pending: Pending } {
  let state = start;
  let pending: Pending = null;
  for (const item of events) {
    let e: PopupEvent;
    if (item === 'fire') {
      if (!pending) throw new Error('no timer pending');
      e = timer(pending.kind, pending.id);
      pending = null;
    } else {
      e = item;
    }
    const step = popupStep(state, e);
    if (step.cancelTimers) pending = null;
    if (step.schedule) pending = step.schedule;
    state = step.state;
  }
  return { state, pending };
}

describe('popupStep: opening a preview', () => {
  test('hover-intent timings', () => {
    expect(POPUP_TIMING).toEqual({ openMs: 120, switchMs: 300, closeMs: 250 });
    expect(POPUP_CLOSED).toEqual({ mode: 'closed', id: null, hoverId: null, inPopup: false });
  });

  test('entering a building while closed waits 120 ms before opening', () => {
    const step = popupStep(POPUP_CLOSED, enter('weldon'));
    expect(step.state).toEqual({ mode: 'closed', id: null, hoverId: 'weldon', inPopup: false });
    expect(step.schedule).toEqual({ kind: 'open', id: 'weldon', ms: 120 });
  });

  test('the open timer shows the preview while the pointer is still on that building', () => {
    const r = run(POPUP_CLOSED, [enter('weldon'), 'fire']);
    expect(r.state).toEqual(preview('weldon'));
    expect(r.pending).toBeNull();
  });

  test('the open timer is ignored once the pointer has left or moved to another building', () => {
    const left: PopupState = { ...POPUP_CLOSED, hoverId: null };
    expect(popupStep(left, timer('open', 'weldon')).state).toBe(left);
    const moved: PopupState = { ...POPUP_CLOSED, hoverId: 'taylor' };
    expect(popupStep(moved, timer('open', 'weldon')).state).toBe(moved);
  });

  test('leaving before the preview opens cancels it', () => {
    const step = popupStep({ ...POPUP_CLOSED, hoverId: 'weldon' }, leave);
    expect(step.state).toEqual(POPUP_CLOSED);
    expect(step.cancelTimers).toBe(true);
    expect(step.schedule).toBeNull();
  });

  test('moving straight to another building waits for that one instead', () => {
    expect(run(POPUP_CLOSED, [enter('weldon'), leave, enter('taylor')]).pending).toEqual({ kind: 'open', id: 'taylor', ms: 120 });
    expect(run(POPUP_CLOSED, [enter('weldon'), leave, enter('taylor'), 'fire']).state).toEqual(preview('taylor'));
  });

  test('popup and stray timer events while closed change nothing', () => {
    for (const e of [enterPopup, leavePopup, timer('switch', 'weldon'), timer('close', 'weldon')]) {
      const step = popupStep(POPUP_CLOSED, e);
      expect(step.state).toBe(POPUP_CLOSED);
      expect(step.schedule).toBeNull();
    }
  });
});

describe('popupStep: switching a preview', () => {
  test('entering another building schedules a switch in 300 ms and keeps the preview', () => {
    const step = popupStep(preview('weldon'), enter('taylor'));
    expect(step.state).toEqual(preview('weldon', { hoverId: 'taylor' }));
    expect(step.schedule).toEqual({ kind: 'switch', id: 'taylor', ms: 300 });
  });

  test('resting on the other building for 300 ms switches to it', () => {
    expect(run(preview('weldon'), [leave, enter('taylor'), 'fire']).state).toEqual(preview('taylor'));
  });

  test('passing over another building (< 300 ms) on the way into the popup never switches', () => {
    const r = run(preview('weldon'), [leave, enter('taylor'), leave, enterPopup]);
    expect(r.state).toEqual(preview('weldon', { hoverId: null, inPopup: true }));
    expect(r.pending).toBeNull();
    // Even a switch timer that fires late is ignored.
    expect(popupStep(r.state, timer('switch', 'taylor')).state).toBe(r.state);
  });

  test('the switch timer is ignored once the pointer has left that building', () => {
    const s = preview('weldon', { hoverId: null });
    expect(popupStep(s, timer('switch', 'taylor')).state).toBe(s);
    const elsewhere = preview('weldon', { hoverId: 'ucc' });
    expect(popupStep(elsewhere, timer('switch', 'taylor')).state).toBe(elsewhere);
  });

  test('the switch timer is ignored while the pointer is in the popup', () => {
    const s = preview('weldon', { hoverId: 'taylor', inPopup: true });
    expect(popupStep(s, timer('switch', 'taylor')).state).toBe(s);
  });

  test('coming back to the open building cancels a pending switch', () => {
    const step = popupStep(preview('weldon', { hoverId: 'taylor' }), enter('weldon'));
    expect(step.state).toEqual(preview('weldon'));
    expect(step.cancelTimers).toBe(true);
    expect(step.schedule).toBeNull();
  });
});

describe('popupStep: closing a preview', () => {
  test('leaving the building onto empty map closes it after 250 ms', () => {
    const step = popupStep(preview('weldon'), leave);
    expect(step.state).toEqual(preview('weldon', { hoverId: null }));
    expect(step.schedule).toEqual({ kind: 'close', id: 'weldon', ms: 250 });
    expect(run(preview('weldon'), [leave, 'fire']).state).toEqual(POPUP_CLOSED);
  });

  test('entering the popup cancels the close, and a late close timer is ignored', () => {
    const r = run(preview('weldon'), [leave, enterPopup]);
    expect(r.state).toEqual(preview('weldon', { hoverId: null, inPopup: true }));
    expect(r.pending).toBeNull();
    expect(popupStep(r.state, timer('close', 'weldon')).state).toBe(r.state);
  });

  test('coming back to the building cancels the close', () => {
    const left = popupStep(preview('weldon'), leave).state;
    const step = popupStep(left, enter('weldon'));
    expect(step.state).toEqual(preview('weldon'));
    expect(step.cancelTimers).toBe(true);
    expect(step.schedule).toBeNull();
    expect(popupStep(step.state, timer('close', 'weldon')).state).toBe(step.state);
  });

  test('the close timer is ignored while the pointer is back on the building or in the popup', () => {
    const onBuilding = preview('weldon');
    expect(popupStep(onBuilding, timer('close', 'weldon')).state).toBe(onBuilding);
    const inPopup = preview('weldon', { hoverId: null, inPopup: true });
    expect(popupStep(inPopup, timer('close', 'weldon')).state).toBe(inPopup);
  });

  test('leaving the popup onto empty map closes it after 250 ms', () => {
    const inPopup = preview('weldon', { hoverId: null, inPopup: true });
    const step = popupStep(inPopup, leavePopup);
    expect(step.state).toEqual(preview('weldon', { hoverId: null }));
    expect(step.schedule).toEqual({ kind: 'close', id: 'weldon', ms: 250 });
    expect(run(inPopup, [leavePopup, 'fire']).state).toEqual(POPUP_CLOSED);
  });

  test('leaving the popup back onto its building keeps it open', () => {
    const r = run(preview('weldon', { hoverId: null, inPopup: true }), [leavePopup, enter('weldon')]);
    expect(r.state).toEqual(preview('weldon'));
    expect(r.pending).toBeNull();
    const step = popupStep(preview('weldon', { inPopup: true }), leavePopup);
    expect(step.state).toEqual(preview('weldon'));
    expect(step.schedule).toBeNull();
  });

  test('leaving the popup onto another building waits 300 ms for a switch', () => {
    const r = run(preview('weldon', { hoverId: null, inPopup: true }), [leavePopup, enter('taylor')]);
    expect(r.pending).toEqual({ kind: 'switch', id: 'taylor', ms: 300 });
    expect(run(preview('weldon', { hoverId: null, inPopup: true }), [leavePopup, enter('taylor'), 'fire']).state).toEqual(preview('taylor'));
    // Out-of-order events (already over the other building when the popup reports the leave) wait the same way.
    expect(popupStep(preview('weldon', { hoverId: 'taylor', inPopup: true }), leavePopup).schedule).toEqual({ kind: 'switch', id: 'taylor', ms: 300 });
  });
});

describe('popupStep: pin and close', () => {
  test('pin opens immediately from any state and cancels timers', () => {
    for (const s of [POPUP_CLOSED, { ...POPUP_CLOSED, hoverId: 'ucc' }, preview('weldon'), preview('weldon', { hoverId: 'taylor' }), pinned('weldon')]) {
      const step = popupStep(s, pin('taylor'));
      expect(step.state).toMatchObject({ mode: 'pinned', id: 'taylor', hoverId: s.hoverId });
      expect(step.cancelTimers).toBe(true);
      expect(step.schedule).toBeNull();
    }
  });

  test('a pin during the open wait wins over the timer', () => {
    const r = run(POPUP_CLOSED, [enter('weldon'), pin('weldon')]);
    expect(r.state).toEqual(pinned('weldon', { hoverId: 'weldon' }));
    expect(r.pending).toBeNull();
  });

  test('while pinned, hover and popup events only track the pointer (never switch or close)', () => {
    let s = pinned('weldon');
    const steps = [enter('taylor'), leave, enterPopup, leavePopup, enter('weldon')].map(e => {
      const step = popupStep(s, e);
      s = step.state;
      return step;
    });
    expect(steps.map(st => [st.state.mode, st.state.id, st.state.hoverId, st.state.inPopup])).toEqual([
      ['pinned', 'weldon', 'taylor', false],
      ['pinned', 'weldon', null, false],
      ['pinned', 'weldon', null, true],
      ['pinned', 'weldon', null, false],
      ['pinned', 'weldon', 'weldon', false],
    ]);
    expect(steps.every(st => st.schedule === null)).toBe(true);
  });

  test('timers never change a pinned popup', () => {
    const s = pinned('weldon', { hoverId: 'taylor' });
    for (const e of [timer('open', 'taylor'), timer('switch', 'taylor'), timer('close', 'weldon')]) expect(popupStep(s, e).state).toBe(s);
  });

  test('pin switches a pinned popup; pinning the same building again changes nothing', () => {
    expect(popupStep(pinned('weldon'), pin('taylor')).state).toEqual(pinned('taylor'));
    const same = pinned('weldon');
    expect(popupStep(same, pin('weldon')).state).toBe(same);
  });

  test('close closes from any state, cancels timers and keeps the building under the pointer', () => {
    for (const s of [POPUP_CLOSED, preview('weldon'), preview('weldon', { hoverId: null, inPopup: true }), pinned('weldon', { hoverId: 'taylor' })]) {
      const step = popupStep(s, close);
      expect(step.state).toEqual({ mode: 'closed', id: null, hoverId: s.hoverId, inPopup: false });
      expect(step.cancelTimers).toBe(true);
      expect(step.schedule).toBeNull();
    }
  });

  test('after Esc it stays closed until the pointer enters a building again', () => {
    const step = popupStep(preview('weldon'), close);
    expect(step.schedule).toBeNull();
    expect(run(step.state, [enter('taylor'), 'fire']).state).toEqual(preview('taylor'));
    expect(run(step.state, [leave, enter('weldon'), 'fire']).state).toEqual(preview('weldon'));
  });
});

describe('placePopup', () => {
  // A 1280 x 748 map; the popup keeps 8 px from its edges and out of the strip at the bottom.
  const view = { top: 8, right: 1272, bottom: 672, left: 8 };
  const size = { w: 352, h: 420, rest: 420, head: 110 };
  const box = (left: number, top: number, w = 160, h = 120) => ({ left, top, right: left + w, bottom: top + h });
  const at = (building: ReturnType<typeof box>, over: Partial<typeof size> = {}, last: PopupSide | null = null) => placePopup(building, { ...size, rest: over.h ?? size.h, ...over }, view, last);
  const covers = (p: Placement, h: number, b: ReturnType<typeof box>) => p.left < b.right && b.left < p.left + size.w && p.top < b.bottom && b.top < p.top + Math.min(h, p.maxHeight);

  describe('beside its building', () => {
    test('on the roomier side, 14 px clear of it, with the tail at its middle', () => {
      expect(at(box(400, 300))).toEqual({ left: 400 + 160 + 14, top: 360 - 230, side: 'right', tail: 230, maxHeight: 672 - 130, tight: false });
      expect(at(box(800, 300))).toMatchObject({ left: 800 - 14 - 352, side: 'left', tail: 230 });
    });

    test('never over any part of it, wherever on the map it is, while a side has room', () => {
      for (let x = -100; x <= 1280; x += 60) {
        for (let y = -60; y <= 740; y += 50) {
          for (const h of [180, 420, 900]) {
            const building = box(x, y);
            const p = at(building, { h });
            expect(covers(p, h, building)).toBe(false);
            expect(p.top).toBeGreaterThanOrEqual(view.top);
            expect(p.top + Math.min(h, p.maxHeight)).toBeLessThanOrEqual(view.bottom);
            expect(p.left).toBeGreaterThanOrEqual(view.left);
            expect(p.left + size.w).toBeLessThanOrEqual(view.right);
          }
        }
      }
    });

    test('opening a section leaves its top, its side and its tail where they are, wherever on the map it is', () => {
      for (let y = -60; y <= 740; y += 20) {
        for (const rest of [180, 300, 420, 540]) {
          const [before, after] = [at(box(400, y), { h: rest }), at(box(400, y), { h: rest + 480, rest }, 'right')];
          expect([after.top, after.left, after.side, after.tail]).toEqual([before.top, before.left, before.side, before.tail]);
          expect(after.maxHeight).toBe(Math.min(POPUP_HEIGHT.max, view.bottom - after.top));
        }
      }
    });

    test('past the middle of the map it starts higher, with room for a section to open, and the tail lower to match', () => {
      expect(at(box(400, 380))).toMatchObject({ top: view.bottom - POPUP_HEIGHT.kept, tail: 440 - (view.bottom - POPUP_HEIGHT.kept), maxHeight: POPUP_HEIGHT.kept });
    });

    test('low on the map it still reaches down past the middle of its building', () => {
      const p = at(box(400, 560));
      expect(p.top).toBe(616 + 48 - 420);
      expect(p.tail).toBe(420 - 48);
      expect(at(box(400, 560), { h: 900 })).toMatchObject({ top: view.top + 24, maxHeight: POPUP_HEIGHT.max });
    });

    test('a short one still has its tail at the building', () => {
      const p = at(box(400, 300), { h: 150 });
      expect(p.tail).toBe(150 - 22);
      expect(p.top + p.tail!).toBe(360);
    });

    test('only what is in view of a building counts', () => {
      const p = at(box(-300, 200, 400, 300));
      expect(p).toMatchObject({ side: 'right', left: 100 + 14 });
      expect(at(box(400, 500, 160, 900)).tail).not.toBeNull();
    });
  });

  describe('which side', () => {
    test('an open popup keeps its side for as long as it fits there', () => {
      expect(at(box(560, 300)).side).toBe('right');
      expect(at(box(560, 300), {}, 'left').side).toBe('left');
      expect(at(box(700, 300), {}, 'right').side).toBe('right');
      expect(at(box(900, 300), {}, 'right').side).toBe('left');
    });

    test('a small pan back and forth across the line flips it at most once', () => {
      let side: PopupSide = 'right';
      let flips = 0;
      const edge = view.right - size.w - 14 - 160; // where it only just fits to the right
      for (let i = 0; i < 40; i++) {
        const next: PopupSide = at(box(edge + (i % 2 ? 6 : -6), 300), {}, side).side;
        if (next !== side) flips++;
        side = next;
      }
      expect(flips).toBeLessThanOrEqual(1);
    });
  });

  describe('a map too narrow for that', () => {
    const narrow = { ...view, right: 760 };
    const on = (building: ReturnType<typeof box>, over: Partial<typeof size> = {}, last: PopupSide | null = null) => placePopup(building, { ...size, rest: over.h ?? size.h, ...over }, narrow, last);

    test('above its building, clear of its floors, with the tail pointing down at it', () => {
      expect(on(box(300, 480))).toEqual({ left: 380 - 176, top: 480 - 14 - 420, side: 'above', tail: 176, maxHeight: 480 - 14 - 8, tight: false });
    });

    test('below it when there is clearly more room', () => {
      expect(on(box(300, 100))).toMatchObject({ top: 220 + 14, side: 'below', maxHeight: 672 - 234 });
      expect(on(box(300, 270))).toMatchObject({ side: 'above' });
    });

    test('never over its floors while either side has usable room', () => {
      for (const h of [60, 110, 150, 200]) {
        for (let y = -40; y <= 700; y += 4) {
          for (const last of [null, 'above', 'below'] as const) {
            const building = box(300, y, 160, h);
            if (Math.max(y - 14 - narrow.top, narrow.bottom - (y + h + 14)) < POPUP_HEIGHT.min) continue;
            expect(covers(on(building, {}, last), size.h, building)).toBe(false);
          }
        }
      }
    });

    test('contents too tall for the room are cut to exactly that room', () => {
      const p = on(box(300, 420), { h: 900 });
      expect(p).toMatchObject({ top: narrow.top, maxHeight: 420 - 14 - 8, side: 'above' });
      expect(p.tail).not.toBeNull();
    });

    test('near an edge it stays in view and the tail moves toward the building, clear of the corners', () => {
      expect(on(box(240, 480), { h: 300 })).toMatchObject({ left: 320 - 176, tail: 176 });
      expect(placePopup(box(8, 480, 100, 100), { ...size, h: 300 }, { ...narrow, right: 400 })).toMatchObject({ left: 8, side: 'above', tail: 50 });
    });

    test('an open popup keeps its side until the other is clearly better, and goes beside the building once that has room', () => {
      expect(on(box(300, 272, 160, 40)).side).toBe('below');
      expect(on(box(300, 272, 160, 40), {}, 'above').side).toBe('above');
      expect(on(box(220, 480)).side).toBe('right');
      expect(on(box(220, 480), {}, 'above').side).toBe('above');
      expect(on(box(150, 480), {}, 'above').side).toBe('right');
    });
  });

  test('a building that fills the map: it lies over the roomier side of it, without a tail', () => {
    expect(at(box(-200, -100, 1200, 1000))).toMatchObject({ side: 'right', tail: null, left: view.right - 352 });
    expect(at(box(200, -100, 1400, 1000))).toMatchObject({ side: 'left', tail: null, left: view.left });
  });

  test('a building out of sight: it waits at the edge nearest it, without a tail, whatever the building does out there', () => {
    const p = at(box(2000, 300));
    expect(p).toMatchObject({ left: view.right - 14 - 352, side: 'left', tail: null });
    for (const x of [1500, 5000, 90_000]) expect(at(box(x, 300))).toEqual(p);
    expect(at(box(400, -900))).toMatchObject({ top: view.top, tail: null });
  });

  test('very little height: it fills the area, and a header that would leave little room under it scrolls with the rest', () => {
    const low = { ...view, bottom: 208 };
    expect(placePopup(box(400, 60, 160, 60), size, low)).toMatchObject({ top: 8, maxHeight: 200, tight: true });
    expect(placePopup(box(400, 60, 160, 60), { ...size, head: 70 }, low)).toMatchObject({ tight: false });
  });

  test('never taller than its largest size, however much room there is', () => {
    expect(placePopup(box(400, 300), { ...size, h: 2000 }, { ...view, bottom: 1600 }).maxHeight).toBe(POPUP_HEIGHT.max);
  });

  test('whole pixels, so the text stays sharp and its edges do not shake as the map moves', () => {
    const p = at({ left: 400.4, top: 300.3, right: 560.7, bottom: 419.9 });
    for (const n of [p.left, p.top, p.tail!, p.maxHeight]) expect(Number.isInteger(n)).toBe(true);
  });

  test('fills and returns `out` when given one', () => {
    const out = at(box(400, 300));
    expect(placePopup(box(800, 300), size, view, null, out)).toBe(out);
    expect(out.side).toBe('left');
  });
});
