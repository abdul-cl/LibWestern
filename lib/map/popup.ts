// The building popup: which building it shows and when (a hover-intent state machine), and where it goes on screen.
// Pure: MapApp runs the timers this asks for, and BuildingPopup writes the placement to the DOM.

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

/** Where the popup goes, in stage pixels: its top-left corner, which side of the anchor, and the tail's x inside it. */
export interface Placement {
  left: number;
  top: number;
  side: 'above' | 'below';
  /** Null: no tail (the anchor is off screen, or the popup had to be pushed away from it). */
  tailX: number | null;
}

/** The tail stays at least this far (px) from the popup's left and right edges, clear of the rounded corners. */
const TAIL_INSET = 18;
const DEFAULT_GAP = 14;

/** `n` limited to [lo, hi]; `lo` wins when the range is empty. */
const clamp = (n: number, lo: number, hi: number): number => Math.max(lo, Math.min(n, hi));

/** With at least this much room (px) above its building, the popup opens above it, its body scrolling if need be. */
export const POPUP_MIN_ABOVE = 280;

/**
 * The tallest the popup may be (px) for a building whose anchor is at `anchorY`: all the room above it when that is at
 * least POPUP_MIN_ABOVE, else the room on the roomier side, less `slack`. A popup no taller than this fits beside its
 * building with its tail (placePopup never has to clamp it over the building) even after the building moves up to
 * `slack` px up or down, and opens above it whenever there is a comfortable amount of room there. An anchor outside the
 * view counts as at its edge.
 */
export function popupMaxHeight(anchorY: number, view: { top: number; bottom: number }, gap: number = DEFAULT_GAP, slack = 0): number {
  const y = clamp(anchorY, view.top, view.bottom);
  const above = y - gap - view.top;
  const below = view.bottom - y - gap;
  return (above >= POPUP_MIN_ABOVE ? above : Math.max(above, below)) - slack;
}

/** A fitted popup is fitted again once its building has moved this far (px) up or down; fits leave this much slack. */
export const REFIT_MOVE_PX = 24;

/** What the popup's height was last fitted for: its building's anchor y (stage px), and the side the popup then took. */
export interface PopupFit {
  anchorY: number;
  side: Placement['side'];
}

/**
 * Whether to fit the popup's height again (popupMaxHeight): it has changed sides, or its building has moved more than
 * REFIT_MOVE_PX up or down since its last fit (a pan or zoom), so the room beside the building has changed.
 */
export function needsRefit(last: Readonly<PopupFit>, placement: Pick<Placement, 'side'>, anchorY: number): boolean {
  return placement.side !== last.side || Math.abs(anchorY - last.anchorY) > REFIT_MOVE_PX;
}

/**
 * Places a `size` popup `gap` px above `anchor` (or below it when there is no room above), fully inside `view`. Without
 * room on either side it takes the side with more room and is clamped into the view. An off-screen anchor is first
 * clamped into the view. The tail points at the anchor unless the anchor is off screen or the popup was clamped away
 * from it. Fills `out` when given one (so a per-frame caller allocates nothing).
 */
export function placePopup(
  anchor: { x: number; y: number; onScreen: boolean },
  size: { w: number; h: number },
  view: { top: number; right: number; bottom: number; left: number },
  gap: number = DEFAULT_GAP,
  out: Placement = { left: 0, top: 0, side: 'above', tailX: null },
): Placement {
  const { w, h } = size;
  const x = anchor.onScreen ? anchor.x : clamp(anchor.x, view.left, view.right);
  const y = anchor.onScreen ? anchor.y : clamp(anchor.y, view.top, view.bottom);
  const above = y - gap - h;
  const below = y + gap;
  let side: Placement['side'];
  if (above >= view.top) side = 'above';
  else if (below + h <= view.bottom) side = 'below';
  else side = y - view.top >= view.bottom - y ? 'above' : 'below';
  const ideal = side === 'above' ? above : below;
  const top = clamp(ideal, view.top, view.bottom - h);
  out.left = clamp(x - w / 2, view.left, view.right - w);
  out.top = top;
  out.side = side;
  out.tailX = anchor.onScreen && top === ideal ? clamp(x - out.left, TAIL_INSET, w - TAIL_INSET) : null;
  return out;
}
