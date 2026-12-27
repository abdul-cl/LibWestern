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
  // A 1000 x 700 stage with an 8 px margin.
  const view = { top: 8, right: 992, bottom: 692, left: 8 };
  const size = { w: 340, h: 300, head: 110 };
  const on = (x: number, y: number) => ({ x, y, onScreen: true });
  const off = (x: number, y: number) => ({ x, y, onScreen: false });

  test('centred above its building, 14 px clear of it, with the tail pointing at it', () => {
    expect(placePopup(on(500, 500), size, view)).toEqual({ left: 330, top: 186, side: 'above', tailX: 170, maxHeight: 478, tight: false });
  });

  test('just fits above at the top of the view', () => {
    expect(placePopup(on(500, 322), size, view)).toMatchObject({ top: 8, side: 'above', tailX: 170, maxHeight: 300 });
  });

  test('with little room above and more below, it hangs below', () => {
    expect(placePopup(on(500, 200), size, view)).toMatchObject({ left: 330, top: 214, side: 'below', tailX: 170, maxHeight: 478 });
  });

  test('near the left and right edges it stays in view and the tail moves toward the building, clear of the corners', () => {
    expect(placePopup(on(60, 500), size, view)).toMatchObject({ left: 8, tailX: 52 });
    expect(placePopup(on(10, 500), size, view)).toMatchObject({ left: 8, tailX: 20 });
    expect(placePopup(on(900, 500), size, view)).toMatchObject({ left: 652, tailX: 248 });
    expect(placePopup(on(985, 500), size, view)).toMatchObject({ left: 652, tailX: 320 });
  });

  test('contents too tall for the room are cut to exactly that room, beside the building with the tail', () => {
    const tall = { ...size, h: 900 };
    expect(placePopup(on(500, 400), tall, view)).toMatchObject({ top: 8, side: 'above', tailX: 170, maxHeight: 378 });
    expect(placePopup(on(500, 250), tall, view)).toMatchObject({ top: 264, side: 'below', tailX: 170, maxHeight: 428 });
  });

  test('never taller than its largest size, however much room there is', () => {
    const p = placePopup(on(500, 1150), { ...size, h: 2000 }, { ...view, bottom: 1200 });
    expect(p).toMatchObject({ side: 'above', maxHeight: POPUP_HEIGHT.max, top: 1150 - 14 - POPUP_HEIGHT.max });
    expect(p.tailX).not.toBeNull();
  });

  test('a building in the strip kept for the key: the popup ends at the bottom of its area, without a tail', () => {
    expect(placePopup(on(500, 680), size, { ...view, bottom: 624 })).toMatchObject({ top: 324, side: 'above', tailX: null, maxHeight: 616 });
  });

  test('wider than the view, it starts at the left edge', () => {
    expect(placePopup(on(100, 500), { ...size, w: 400 }, { ...view, right: 308 })).toMatchObject({ left: 8 });
  });

  test('whole pixels, so the text stays sharp and the top edge does not shake as the map moves', () => {
    const tall = { ...size, h: 900 };
    for (const y of [400.2, 400.4, 399.6]) expect(placePopup(on(500.3, y), tall, view)).toMatchObject({ left: 330, top: 8, maxHeight: 378 });
  });

  test('fills and returns `out` when given one', () => {
    const out: Placement = { left: 0, top: 0, side: 'below', tailX: null, maxHeight: 0, tight: true };
    expect(placePopup(on(500, 500), size, view, null, out)).toBe(out);
    expect(out).toEqual({ left: 330, top: 186, side: 'above', tailX: 170, maxHeight: 478, tight: false });
  });

  describe('off screen', () => {
    test('it waits at the edge nearest its building, without a tail', () => {
      expect(placePopup(off(1500, -200), size, view)).toMatchObject({ left: 652, top: 22, side: 'below', tailX: null });
      expect(placePopup(off(-300, 2000), size, view)).toMatchObject({ left: 8, top: 378, side: 'above', tailX: null });
    });

    test('a building moving about out there changes nothing', () => {
      const tall = { ...size, h: 900 };
      const above = placePopup(off(500, -20), tall, view);
      const below = placePopup(off(500, 760), tall, view);
      for (let d = 0; d <= 400; d += 10) {
        expect(placePopup(off(500, -20 - d), tall, view, above.side)).toEqual(above);
        expect(placePopup(off(500, 760 + d), tall, view, below.side)).toEqual(below);
      }
    });
  });

  describe('very little height (a short window, or a high browser zoom)', () => {
    // 1200 x 384: a wide screen zoomed in.
    const short = { top: 8, right: 1192, bottom: 255, left: 8 };
    const tall = { ...size, h: 540 };

    test('it keeps a usable height, over its building if need be, and then has no tail', () => {
      expect(placePopup(on(600, 130), tall, short)).toMatchObject({ maxHeight: POPUP_HEIGHT.min, tailX: null });
    });

    test('it fills an area shorter than that', () => {
      const tiny = { ...short, bottom: 171 };
      for (let y = 0; y < 240; y += 6) expect(placePopup(on(600, y), tall, tiny)).toMatchObject({ top: 8, maxHeight: 163 });
    });

    test('a header that would leave little room under it scrolls with the rest', () => {
      expect(placePopup(on(600, 130), tall, short).tight).toBe(true); // 220 px, 110 of them the header
      expect(placePopup(on(500, 400), tall, view).tight).toBe(false); // 378 px
      expect(placePopup(on(500, 400), { ...tall, head: 270 }, view).tight).toBe(true); // a very long name
      expect(placePopup(on(600, 130), { w: 340, h: 100, head: 60 }, short).tight).toBe(false); // nothing is cut off
    });
  });

  describe('which side', () => {
    const at = (y: number, last: PopupSide | null, h = 900) => placePopup(on(500, y), { ...size, h }, view, last).side;

    test('above, unless it is cramped there and clearly roomier below', () => {
      expect(at(310, null)).toBe('above'); // 288 px above, 368 below
      expect(at(309, null)).toBe('below');
      expect(POPUP_HEIGHT.above).toBe(380);
      const tall = { ...view, bottom: 1400 };
      expect(placePopup(on(500, 402), size, tall).side).toBe('above'); // 380 px above, 984 below
      expect(placePopup(on(500, 401), size, tall).side).toBe('below');
      const low = { ...view, bottom: 300 };
      expect(placePopup(on(500, 114), size, low).side).toBe('above'); // 92 px above, 172 below
      expect(placePopup(on(500, 113), size, low).side).toBe('below');
    });

    test('an open popup keeps its side until the other is clearly better', () => {
      expect([at(305, 'above'), at(298, 'above'), at(297, 'above')]).toEqual(['above', 'above', 'below']);
      expect([at(310, 'below'), at(321, 'below'), at(322, 'below')]).toEqual(['below', 'below', 'above']);
    });

    test('a small pan back and forth across the line flips it at most once', () => {
      let side: PopupSide | null = 'above';
      let flips = 0;
      for (let i = 0; i < 40; i++) {
        const next = at(309 + (i % 2 ? 11 : -11), side);
        if (next !== side) flips++;
        side = next;
      }
      expect(flips).toBeLessThanOrEqual(1);
    });

    test('never depends on what is in the popup, so opening a section or loading data cannot flip it', () => {
      for (let y = 0; y <= 700; y += 5) {
        for (const last of [null, 'above', 'below'] as const) expect(at(y, last, 90)).toBe(at(y, last, 1200));
      }
    });
  });

  test('always inside its area, never under its usable height, and never over the building it points at', () => {
    for (const height of [120, 247, 400, 700, 1000]) {
      const area = { top: 8, right: 992, bottom: 8 + height, left: 8 };
      for (const h of [90, 330, 900]) {
        for (const last of [null, 'above', 'below'] as const) {
          for (let y = 0; y <= height + 84; y += 7) {
            const p = placePopup(on(500, y), { ...size, h }, area, last);
            const shown = Math.min(h, p.maxHeight);
            expect(p.top).toBeGreaterThanOrEqual(area.top);
            expect(p.top + shown).toBeLessThanOrEqual(area.bottom);
            expect(p.maxHeight).toBeGreaterThanOrEqual(Math.min(POPUP_HEIGHT.min, height));
            if (p.tailX !== null) expect(p.side === 'above' ? y - (p.top + shown) : p.top - y).toBe(14);
            // In a window of ordinary height there is always room for it beside the building.
            else if (height >= 700) expect(y).toBeGreaterThan(area.bottom + 14);
          }
        }
      }
    }
  });
});
