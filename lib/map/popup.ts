// The building popup: which building it shows and when (a hover-intent state machine), and where it goes on screen.
// Pure: usePopupState runs the timers this asks for, and useAnchoredPlacement writes the placement to the DOM.

/** Hover intent (ms): rest this long on a building to open its preview, on another to switch, off both to close. */
export const POPUP_TIMING = { openMs: 120, switchMs: 300, closeMs: 250 } as const;

export type PopupMode = 'closed' | 'preview' | 'pinned';

/**
 * `id`: the building the popup shows (null when closed). `hoverId`: the building under a fine pointer, if any (touch
 * never hovers). `inPopup`: the pointer is over the popup.
 */
export interface PopupState {
  mode: PopupMode;
  id: string | null;
  hoverId: string | null;
  inPopup: boolean;
}

type TimerKind = 'open' | 'switch' | 'close';

export type PopupEvent =
  | { type: 'enterBuilding'; id: string }
  | { type: 'leaveBuilding' }
  | { type: 'enterPopup' }
  | { type: 'leavePopup' }
  | { type: 'pin'; id: string } // click (fine pointer) or tap (touch) on a building, pill or edge pointer
  | { type: 'close' } // close button, Esc, click/tap on empty map
  | { type: 'timer'; kind: TimerKind; id: string | null };

/**
 * The next state, plus what to do with the one pending timer: `cancelTimers` drops it, and `schedule` replaces it with
 * a new one that sends `{ type: 'timer', kind, id }` after `ms`.
 */
export interface PopupStep {
  state: PopupState;
  schedule: { kind: TimerKind; id: string | null; ms: number } | null;
  cancelTimers: boolean;
}

export const POPUP_CLOSED: PopupState = { mode: 'closed', id: null, hoverId: null, inPopup: false };

const DELAY: Record<TimerKind, number> = { open: POPUP_TIMING.openMs, switch: POPUP_TIMING.switchMs, close: POPUP_TIMING.closeMs };

/** `s` with `patch` applied; `s` itself when nothing changes, so callers can skip a render. */
function update(s: PopupState, patch: Partial<PopupState>): PopupState {
  for (const key of Object.keys(patch) as (keyof PopupState)[]) {
    if (patch[key] !== s[key]) return { ...s, ...patch };
  }
  return s;
}

const stay = (state: PopupState): PopupStep => ({ state, schedule: null, cancelTimers: false });
const cancel = (state: PopupState): PopupStep => ({ state, schedule: null, cancelTimers: true });
const wait = (state: PopupState, kind: TimerKind, id: string | null): PopupStep => ({ state, schedule: { kind, id, ms: DELAY[kind] }, cancelTimers: false });

function onTimer(s: PopupState, kind: TimerKind, id: string | null): PopupState {
  switch (kind) {
    case 'open':
      return s.mode === 'closed' && id !== null && s.hoverId === id ? update(s, { mode: 'preview', id, inPopup: false }) : s;
    case 'switch':
      return s.mode === 'preview' && id !== null && id !== s.id && s.hoverId === id && !s.inPopup ? update(s, { id }) : s;
    case 'close':
      return s.mode === 'preview' && id === s.id && s.hoverId !== s.id && !s.inPopup ? update(s, { mode: 'closed', id: null }) : s;
  }
}

/**
 * Hover previews, pins and closing:
 * - closed: resting 120 ms on a building opens its preview.
 * - preview: another building takes over only after the pointer rests on it for 300 ms (so crossing buildings on the
 *   way to the popup never switches it); with the pointer on neither the building nor the popup it closes after 250 ms.
 * - pin (click or tap) opens a building at once and keeps it: hover then only tracks the pointer. close always closes.
 */
export function popupStep(s: PopupState, e: PopupEvent): PopupStep {
  switch (e.type) {
    case 'pin':
      return cancel(update(s, { mode: 'pinned', id: e.id }));
    case 'close':
      return cancel(update(s, { mode: 'closed', id: null, inPopup: false }));
    case 'timer':
      return stay(onTimer(s, e.kind, e.id));
    case 'enterBuilding': {
      const next = update(s, { hoverId: e.id });
      if (s.mode === 'closed') return wait(next, 'open', e.id);
      if (s.mode === 'pinned') return stay(next);
      return e.id === s.id ? cancel(next) : wait(next, 'switch', e.id);
    }
    case 'leaveBuilding': {
      const next = update(s, { hoverId: null });
      if (s.mode === 'pinned') return stay(next);
      if (s.mode === 'closed' || next.inPopup) return cancel(next);
      return wait(next, 'close', s.id);
    }
    case 'enterPopup': {
      if (s.mode === 'closed') return stay(s);
      const next = update(s, { inPopup: true });
      return s.mode === 'preview' ? cancel(next) : stay(next);
    }
    case 'leavePopup': {
      if (s.mode === 'closed') return stay(s);
      const next = update(s, { inPopup: false });
      if (s.mode === 'pinned' || next.hoverId === s.id) return stay(next);
      return next.hoverId === null ? wait(next, 'close', s.id) : wait(next, 'switch', next.hoverId);
    }
  }
}

export type PopupSide = 'above' | 'below';

/** The popup's size (px): its width, its height with nothing cut off, and its header's share of that height. */
export interface PopupSize {
  w: number;
  h: number;
  head: number;
}

/** Where the popup goes, in whole stage pixels. */
export interface Placement {
  left: number;
  top: number;
  side: PopupSide;
  /** The tail's x inside the popup. Null: no tail (the building is off screen, or there is no room beside it). */
  tailX: number | null;
  /** How tall the popup may be; its contents scroll for the rest. */
  maxHeight: number;
  /** Cut so short that little would show under the header if it stayed in place: it scrolls away with the rest. */
  tight: boolean;
}

/**
 * Heights (px). `above`: with at least this much room above its building the popup opens there. `min`: with less room
 * than this on either side it covers the building instead (it is only ever shorter in an area shorter than this).
 */
export const POPUP_HEIGHT = { min: 220, above: 380, max: 640 } as const;

/** With less room than that above, it goes below where there is this much (px) more. */
const ROOMIER = 80;

/** Between the popup and its building's anchor (px): room for the tail. */
const GAP = 14;
/** The tail stays this far (px) from the popup's left and right edges, clear of the rounded corners. */
const TAIL_INSET = 20;
/** An open popup changes sides only once the other is this much (px) better. */
const SIDE_LEAN = 24;
/** The least (px) worth showing under a header that stays in place. */
const UNDER_HEAD_MIN = 120;

/** `n` limited to [lo, hi]; `lo` wins when the range is empty. */
const clamp = (n: number, lo: number, hi: number): number => Math.max(lo, Math.min(n, hi));

/**
 * Above when there is a comfortable amount of room there, or not much less than below; an open popup leans to the side it is
 * on (`last`), so it does not flicker as the map moves. What is in the popup plays no part: opening a section must not
 * send it to the other side.
 */
function pickSide(above: number, below: number, last: PopupSide | null): PopupSide {
  const lean = last === null ? 0 : last === 'above' ? SIDE_LEAN : -SIDE_LEAN;
  return above + lean >= Math.min(POPUP_HEIGHT.above, below - ROOMIER) ? 'above' : 'below';
}

/**
 * Places the popup beside its building's `anchor`, fully inside `view`, and says how tall it may be there: as tall as
 * the room on its side, so it never covers the building while there is usable room beside it. An off-screen building
 * counts as at the edge of the view nearest it, so where it is out there makes no difference. `last` is the side the
 * popup is on now (null: it is just opening). Fills `out` when given one, so a per-frame caller allocates nothing.
 */
export function placePopup(
  anchor: { x: number; y: number; onScreen: boolean },
  size: Readonly<PopupSize>,
  view: { top: number; right: number; bottom: number; left: number },
  last: PopupSide | null = null,
  out: Placement = { left: 0, top: 0, side: 'above', tailX: null, maxHeight: 0, tight: false },
): Placement {
  const x = Math.round(anchor.onScreen ? anchor.x : clamp(anchor.x, view.left, view.right));
  const y = Math.round(anchor.onScreen ? anchor.y : clamp(anchor.y, view.top, view.bottom));
  // Where the popup would end above the building, and start below it.
  const end = Math.min(y - GAP, view.bottom);
  const start = Math.max(y + GAP, view.top);
  const above = end - view.top;
  const below = view.bottom - start;
  const side = pickSide(above, below, last);
  const usable = Math.min(POPUP_HEIGHT.min, view.bottom - view.top);
  const maxHeight = clamp(side === 'above' ? above : below, usable, POPUP_HEIGHT.max);
  const h = Math.min(size.h, maxHeight);
  const top = clamp(side === 'above' ? end - h : start, view.top, view.bottom - h);
  const left = clamp(Math.round(x - size.w / 2), view.left, view.right - size.w);
  const beside = side === 'above' ? top + h === y - GAP : top === y + GAP;
  out.left = left;
  out.top = top;
  out.side = side;
  out.tailX = anchor.onScreen && beside ? clamp(x - left, TAIL_INSET, size.w - TAIL_INSET) : null;
  out.maxHeight = maxHeight;
  out.tight = h < size.h && h - size.head < UNDER_HEAD_MIN;
  return out;
}
