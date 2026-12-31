// Where the building popup goes on screen. Pure: useAnchoredPlacement writes it to the DOM.

import type { Box } from './anchors';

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
