import { describe, expect, test } from 'vitest';
import {
  needsRefit,
  type Placement,
  placePopup,
  POPUP_CLOSED,
  POPUP_MIN_ABOVE,
  POPUP_TIMING,
  type PopupEvent,
  type PopupFit,
  popupMaxHeight,
  type PopupState,
  type PopupStep,
  popupStep,
  REFIT_MOVE_PX,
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
 * Feeds events through popupStep with one pending timer, as MapApp's timer hook does: a step that cancels timers drops
 * it, a new schedule replaces it, and 'fire' runs it now.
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
  const size = { w: 340, h: 300 };
  const on = (x: number, y: number) => ({ x, y, onScreen: true });
  const off = (x: number, y: number) => ({ x, y, onScreen: false });

  test('centred above the anchor with the default 14 px gap and the tail at the anchor', () => {
    expect(placePopup(on(500, 500), size, view)).toEqual({ left: 330, top: 186, side: 'above', tailX: 170 });
  });

  test('just fits above at the top of the view', () => {
    expect(placePopup(on(500, 322), size, view)).toEqual({ left: 330, top: 8, side: 'above', tailX: 170 });
  });

  test('near the top it flips below', () => {
    expect(placePopup(on(500, 200), size, view)).toEqual({ left: 330, top: 214, side: 'below', tailX: 170 });
  });

  test('honours a custom gap', () => {
    expect(placePopup(on(500, 500), size, view, 20)).toMatchObject({ top: 180, side: 'above' });
  });

  test('near the left edge it is clamped and the tail moves toward the anchor (never closer than 18 px to a corner)', () => {
    expect(placePopup(on(60, 500), size, view)).toEqual({ left: 8, top: 186, side: 'above', tailX: 52 });
    expect(placePopup(on(10, 500), size, view)).toMatchObject({ left: 8, tailX: 18 });
  });

  test('near the right edge it is clamped and the tail moves toward the anchor', () => {
    expect(placePopup(on(900, 500), size, view)).toEqual({ left: 652, top: 186, side: 'above', tailX: 248 });
    expect(placePopup(on(985, 500), size, view)).toMatchObject({ left: 652, tailX: 322 });
  });

  test('an off-screen anchor is clamped into the view first, with no tail', () => {
    // Up and to the right: hangs below the top edge, at the right edge.
    expect(placePopup(off(1500, -200), size, view)).toEqual({ left: 652, top: 22, side: 'below', tailX: null });
    // Down and to the left: sits above the bottom edge, at the left edge.
    expect(placePopup(off(-300, 2000), size, view)).toEqual({ left: 8, top: 378, side: 'above', tailX: null });
  });

  test('when neither side fits it uses the side with more room, clamped into the view, with no tail', () => {
    const tall = { w: 340, h: 500 };
    // 322 px above, 362 px below: below wins and is clamped to end at the bottom of the view.
    expect(placePopup(on(500, 330), tall, view)).toEqual({ left: 330, top: 192, side: 'below', tailX: null });
    // 392 px above, 292 below: above wins and is clamped to start at the top of the view.
    expect(placePopup(on(500, 400), tall, view)).toEqual({ left: 330, top: 8, side: 'above', tailX: null });
  });

  test('a popup taller than the view starts at the top of the view', () => {
    expect(placePopup(on(500, 300), { w: 340, h: 800 }, view)).toMatchObject({ top: 8, tailX: null });
    expect(placePopup(on(500, 600), { w: 340, h: 800 }, view)).toMatchObject({ top: 8, tailX: null });
  });

  test('stays inside the view when the anchor is on screen but below it (in the strip kept for the key)', () => {
    const keyClear = { ...view, bottom: 624 };
    // Above would end at 666, past the view's bottom: clamped up to end at 624, so no tail.
    expect(placePopup(on(500, 680), size, keyClear)).toEqual({ left: 330, top: 324, side: 'above', tailX: null });
  });

  test('a popup wider than the view starts at its left edge', () => {
    expect(placePopup(on(100, 500), { w: 400, h: 300 }, { top: 8, right: 308, bottom: 692, left: 8 })).toMatchObject({ left: 8 });
  });

  test('fills and returns `out` when given one', () => {
    const out: Placement = { left: 0, top: 0, side: 'below', tailX: null };
    expect(placePopup(on(500, 500), size, view, undefined, out)).toBe(out);
    expect(out).toEqual({ left: 330, top: 186, side: 'above', tailX: 170 });
  });
});

describe('popupMaxHeight', () => {
  // The desktop layer of a 1400 x 900 window: 8 px from the top, 76 px kept at the bottom of an 847 px map.
  const view = { top: 8, bottom: 771 };

  test('all the room above the building when that is comfortable, so the popup opens above it', () => {
    expect(POPUP_MIN_ABOVE).toBe(280);
    // Weldon, open, in the opening view: 357 px above it.
    expect(popupMaxHeight(379, view)).toBe(357);
    expect(popupMaxHeight(700, view)).toBe(678);
  });

  test('the roomier side when there is too little room above', () => {
    expect(popupMaxHeight(150, view)).toBe(607); // 128 px above, 607 below
    expect(popupMaxHeight(30, view)).toBe(727);
  });

  test('on a short view where neither side is comfortable, the roomier one', () => {
    const short = { top: 8, bottom: 300 };
    expect(popupMaxHeight(200, short)).toBe(178);
    expect(popupMaxHeight(100, short)).toBe(186);
  });

  test('an anchor outside the view counts as at its edge, and the gap is honoured', () => {
    expect(popupMaxHeight(-500, view)).toBe(749);
    expect(popupMaxHeight(5000, view)).toBe(749);
    expect(popupMaxHeight(379, view, 20)).toBe(351);
  });

  test('a popup no taller than that always fits beside its building, with its tail', () => {
    for (let y = view.top; y <= view.bottom; y += 7) {
      const h = popupMaxHeight(y, view);
      const p = placePopup({ x: 500, y, onScreen: true }, { w: 340, h }, { ...view, left: 8, right: 992 });
      expect(p.tailX).not.toBeNull();
      expect(p.top).toBeGreaterThanOrEqual(view.top);
      expect(p.top + h).toBeLessThanOrEqual(view.bottom);
      // Above whenever the room above is comfortable.
      if (y - 14 - view.top >= POPUP_MIN_ABOVE) expect(p.side).toBe('above');
    }
  });

  test('a slack leaves that much room to spare on the chosen side', () => {
    expect(popupMaxHeight(379, view, 14, 24)).toBe(333);
    expect(popupMaxHeight(150, view, 14, 24)).toBe(583);
  });

  test('fitted with a slack of REFIT_MOVE_PX, it still fits beside its building after it moves that far either way', () => {
    for (let y = view.top + REFIT_MOVE_PX; y <= view.bottom - REFIT_MOVE_PX; y += 9) {
      const h = popupMaxHeight(y, view, 14, REFIT_MOVE_PX);
      for (const d of [-REFIT_MOVE_PX, -10, 0, 10, REFIT_MOVE_PX]) {
        const p = placePopup({ x: 500, y: y + d, onScreen: true }, { w: 340, h }, { ...view, left: 8, right: 992 });
        expect(p.tailX).not.toBeNull();
      }
    }
  });
});

describe('needsRefit', () => {
  const last: PopupFit = { anchorY: 400, side: 'above' };

  test('when the popup has changed sides since its last fit', () => {
    expect(needsRefit(last, { side: 'below' }, 400)).toBe(true);
    expect(needsRefit(last, { side: 'above' }, 400)).toBe(false);
  });

  test('when its building has moved more than REFIT_MOVE_PX up or down since its last fit', () => {
    expect(REFIT_MOVE_PX).toBe(24);
    expect(needsRefit(last, { side: 'above' }, 424)).toBe(false);
    expect(needsRefit(last, { side: 'above' }, 376)).toBe(false);
    expect(needsRefit(last, { side: 'above' }, 424.5)).toBe(true);
    expect(needsRefit(last, { side: 'above' }, 375)).toBe(true);
  });

  test('a popup fitted low on the map and then panned near the top: the stale fit covers the building, a refit puts it below with its tail', () => {
    const fullView = { top: 8, right: 992, bottom: 771, left: 8 };
    // Fitted for an anchor 68% down an 847 px map (as after a tap), then the map is panned until the anchor is at 300.
    const fitted: PopupFit = { anchorY: 576, side: 'above' };
    const stale = placePopup({ x: 500, y: 300, onScreen: true }, { w: 340, h: popupMaxHeight(576, fullView, 14, REFIT_MOVE_PX) }, fullView);
    expect(stale.tailX).toBeNull();
    expect(needsRefit(fitted, stale, 300)).toBe(true);
    const refitted = placePopup({ x: 500, y: 300, onScreen: true }, { w: 340, h: popupMaxHeight(300, fullView, 14, REFIT_MOVE_PX) }, fullView);
    expect(refitted.side).toBe('below');
    expect(refitted.tailX).not.toBeNull();
  });
});
