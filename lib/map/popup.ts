// The building popup: which building it shows and when (a hover-intent state machine), and where it goes on screen.
// Pure: usePopupState runs the timers this asks for, and useAnchoredPlacement writes the placement to the DOM.

import type { Box } from './anchors';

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

export type PopupSide = 'right' | 'left' | 'above' | 'below';

/** The popup's size (px): its width, its height with nothing cut off, that height with its sections closed, and its header's share of it. */
export interface PopupSize {
  w: number;
  h: number;
  rest: number;
  head: number;
}

/** Where the popup goes, in whole stage pixels. */
export interface Placement {
  left: number;
  top: number;
  side: PopupSide;
  /**
   * Where the tail is on the edge that faces the building: px down it when the popup is beside the building, px along it
   * when it is above or below. Null: no tail (the building is out of sight, or the popup has to lie over it).
   */
  tail: number | null;
  /** How tall the popup may be; its contents scroll for the rest. */
  maxHeight: number;
  /** Cut so short that little would show under the header if it stayed in place: it scrolls away with the rest. */
  tight: boolean;
}

/** How wide the popup is (px), as in popup.css. */
export const POPUP_WIDTH = 352;

/**
 * Heights (px). `min`: what is worth opening above or below a building. `above`: with this much room above its building the
 * popup goes there rather than below. `kept`: beside a building it goes far enough up to have this much room, so that a
 * section can open, as long as it still reaches down to the building.
 */
export const POPUP_HEIGHT = { min: 220, above: 380, kept: 520, max: 640 } as const;

/** With less room than that above, it goes below where there is this much (px) more. */
const ROOMIER = 80;
/** Between the popup and its building (px): room for the tail. */
const GAP = 14;
/** The tail stays this far (px) from the popup's corners, clear of their rounding. */
const TAIL_INSET = 22;
/** Beside a building, the popup starts this far (px) above the middle of it, and ends at least so far below it. */
const RISE = 230;
const REACH = 48;
/** An open popup changes sides only once there is this much (px) to spare on the other. */
const SIDE_LEAN = 24;
/** The least (px) worth showing under a header that stays in place. */
const UNDER_HEAD_MIN = 120;

/** On a map this wide (px) there is room for the popup beside a building in the middle of it. */
export const WIDE_MAP = 2 * (POPUP_WIDTH + GAP + 8) + 200;

/** `n` limited to [lo, hi]; `lo` wins when the range is empty. */
const clamp = (n: number, lo: number, hi: number): number => Math.max(lo, Math.min(n, hi));

/**
 * Beside the building where the popup fits, on the side it is on already (`last`) or the roomier one. Otherwise above or
 * below, and where there is no room there either, at the roomier side over the building. What is in the popup plays no
 * part: opening a section must not send it to another side.
 */
function pickSide(right: number, left: number, above: number, below: number, w: number, last: PopupSide | null): PopupSide {
  const spare = last === null ? 0 : SIDE_LEAN;
  const fitsRight = right >= w + (last === 'right' ? 0 : spare);
  const fitsLeft = left >= w + (last === 'left' ? 0 : spare);
  if (last === 'right' && fitsRight) return 'right';
  if (last === 'left' && fitsLeft) return 'left';
  if (fitsRight || fitsLeft) return fitsRight && (!fitsLeft || right >= left) ? 'right' : 'left';
  if (Math.max(above, below) >= POPUP_HEIGHT.min) {
    // Never where it would have to lie over the building while the other side has usable room.
    const fitsAbove = above >= POPUP_HEIGHT.min + (last === 'below' ? SIDE_LEAN : 0);
    const fitsBelow = below >= POPUP_HEIGHT.min + (last === 'above' ? SIDE_LEAN : 0);
    if (!fitsAbove || !fitsBelow) return fitsAbove || (!fitsBelow && above >= below) ? 'above' : 'below';
    const lean = last === 'above' ? SIDE_LEAN : last === 'below' ? -SIDE_LEAN : 0;
    return above + lean >= Math.min(POPUP_HEIGHT.above, below - ROOMIER) ? 'above' : 'below';
  }
  return right + (last === 'right' ? SIDE_LEAN : last === 'left' ? -SIDE_LEAN : 0) >= left ? 'right' : 'left';
}

/**
 * Places the popup next to its `building`'s box on the stage, which takes in all of its floors come apart, fully inside
 * `view`, and says how tall it may be there. It never lies over the building while there is usable room round it. A
 * building out of sight counts as at the edge of the view nearest it. `last` is the side the popup is on now (null: it is
 * just opening). Fills `out` when given one, so a per-frame caller allocates nothing.
 */
export function placePopup(
  building: Readonly<Box>,
  size: Readonly<PopupSize>,
  view: Readonly<Box>,
  last: PopupSide | null = null,
  out: Placement = { left: 0, top: 0, side: 'right', tail: null, maxHeight: 0, tight: false },
): Placement {
  const seen = building.right >= view.left && building.left <= view.right && building.bottom >= view.top && building.top <= view.bottom;
  // What of the building is in the view.
  const l = Math.round(clamp(building.left, view.left, view.right));
  const r = Math.round(clamp(building.right, view.left, view.right));
  const t = Math.round(clamp(building.top, view.top, view.bottom));
  const b = Math.round(clamp(building.bottom, view.top, view.bottom));
  const midX = Math.round((l + r) / 2);
  const midY = Math.round((t + b) / 2);
  // Where the popup would start or end on each side of it.
  const [toRight, toLeft, over, under] = [r + GAP, l - GAP, t - GAP, b + GAP];
  const side = pickSide(view.right - toRight, toLeft - view.left, over - view.top, view.bottom - under, size.w, last);
  const beside = side === 'right' || side === 'left';
  const tallest = Math.min(POPUP_HEIGHT.max, view.bottom - view.top);
  let clear: boolean;
  let h: number;
  if (beside) {
    // From its height with every section closed, so it stays where it is while one opens: it grows down, and then scrolls.
    const rest = Math.min(size.rest, tallest);
    const lowest = Math.min(view.bottom - rest, Math.max(view.bottom - POPUP_HEIGHT.kept, midY + REACH - rest));
    out.top = clamp(midY - Math.min(RISE, rest - TAIL_INSET), view.top, lowest);
    out.maxHeight = Math.min(tallest, view.bottom - out.top);
    h = Math.min(size.h, out.maxHeight);
    out.left = clamp(side === 'right' ? toRight : toLeft - size.w, view.left, view.right - size.w);
    clear = side === 'right' ? out.left === toRight : out.left + size.w === toLeft;
  } else {
    out.maxHeight = clamp(side === 'above' ? over - view.top : view.bottom - under, Math.min(POPUP_HEIGHT.min, tallest), tallest);
    h = Math.min(size.h, out.maxHeight);
    out.top = clamp(side === 'above' ? over - h : under, view.top, view.bottom - h);
    out.left = clamp(Math.round(midX - size.w / 2), view.left, view.right - size.w);
    clear = side === 'above' ? out.top + h === over : out.top === under;
  }
  out.side = side;
  out.tail = !seen || !clear ? null : beside ? clamp(midY - out.top, TAIL_INSET, h - TAIL_INSET) : clamp(midX - out.left, TAIL_INSET, size.w - TAIL_INSET);
  out.tight = h < size.h && h - size.head < UNDER_HEAD_MIN;
  return out;
}
