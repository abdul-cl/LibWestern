/** The phone layout: a narrow window, or a short touch screen (a phone turned sideways). */
export const PHONE_QUERY = '(max-width: 700px), (max-height: 500px) and (pointer: coarse)';

/**
 * Within it, a phone turned sideways: too short for a sheet over the map, but wide enough for one beside it. The width
 * also keeps out a phone held upright whose keyboard leaves the window shorter than it is wide.
 */
export const SHEET_BESIDE_QUERY = '(min-width: 560px) and (max-height: 500px)';

/** The sheet's peek height, in px, before its header has been measured, and the most of a short stage it may cover. */
export const PEEK_PX = 136;
export const PEEK_MAX_RATIO = 0.4;
/** How much of the stage the sheet covers at half. */
export const HALF_RATIO = 0.55;
/** The middle of the map left above it, down the stage as a fraction of its height. */
export const HALF_MAP_Y = (1 - HALF_RATIO) / 2;
/** The strip just above the sheet where Reset view and the attribution ride (10 px up, 44 px tall): edge chips stay above it. */
export const CONTROLS_STRIP_PX = 56;

export type SheetState = 'peek' | 'half' | 'full';

/** How much of the map the sheet covers at each stop, in px up from the bottom. */
export interface SheetStops {
  peek: number;
  half: number;
  full: number;
}

const ORDER: readonly SheetState[] = ['peek', 'half', 'full'];

/**
 * The stops for a sheet scroller `height` px tall. The peek shows the sheet's header, `header` px. `bottomInset` (the safe area
 * under the home indicator, in px) is added to it, so the same header still shows above the indicator; the peek never exceeds
 * the full height. A sheet `beside` the map covers only the strip under the indicator, whatever its stop, and so has nothing
 * to scroll between.
 */
export function sheetStops(height: number, bottomInset = 0, beside = false, header = PEEK_PX): SheetStops {
  if (beside) {
    const strip = Math.round(bottomInset);
    return { peek: strip, half: strip, full: strip };
  }
  const peek = Math.min(height, Math.round(Math.min(header, height * PEEK_MAX_RATIO) + bottomInset));
  const half = Math.max(peek, Math.round(height * HALF_RATIO));
  return { peek, half, full: height };
}

/** The scroller's scrollTop that puts the sheet at a stop. */
export function scrollTopFor(state: SheetState, stops: SheetStops): number {
  return stops[state] - stops.peek;
}

/** The stop nearest the visible height at a scrollTop; a tie goes to the lower stop. */
export function sheetStateAt(scrollTop: number, stops: SheetStops): SheetState {
  const visible = stops.peek + scrollTop;
  let best: SheetState = 'peek';
  for (const s of ORDER) {
    if (Math.abs(stops[s] - visible) < Math.abs(stops[best] - visible)) best = s;
  }
  return best;
}

/** Whether the sheet is at a stop, and not on its way between two. */
export function isResting(scrollTop: number, stops: SheetStops): boolean {
  return Math.abs(scrollTop - scrollTopFor(sheetStateAt(scrollTop, stops), stops)) < 1;
}

/** The stop the sheet belongs at, which a resize returns it to, and whether it is still gliding there. */
export interface SheetAim {
  readonly stop: SheetState;
  readonly gliding: boolean;
}

/**
 * The aim once the sheet has been seen at a scrollTop. Left alone, it belongs wherever it comes to rest. A glide keeps its
 * goal until it arrives: its first pixel is as good as at rest on the stop it is leaving, and it may pass another. Where
 * there is nothing to scroll between, its position says nothing.
 */
export function settleSheet(aim: SheetAim, scrollTop: number, stops: SheetStops): SheetAim {
  if (stops.full === stops.peek) return aim;
  const at = sheetStateAt(scrollTop, stops);
  if (!isResting(scrollTop, stops) || (aim.gliding ? at !== aim.stop : at === aim.stop)) return aim;
  return { stop: at, gliding: false };
}

/** Where the handle button takes the sheet: peek to half, half to full, and full back down to half. */
export function handleTarget(state: SheetState): SheetState {
  return state === 'half' ? 'full' : 'half';
}

/** The lowest stop at which `px` of the sheet show, but no lower than the one it is at. Full, if none shows that much. */
export function stopToShow(px: number, at: SheetState, stops: SheetStops): SheetState {
  return ORDER.slice(ORDER.indexOf(at)).find(s => stops[s] >= px) ?? 'full';
}

/**
 * How far to scroll a box `height` px tall to bring into sight what lies between `top` and `bottom` (px down from its upper
 * edge): not at all if it can be seen, and never so far that its top is lost.
 */
export function scrollToShow(top: number, bottom: number, height: number): number {
  return top < 0 ? top : Math.max(0, Math.min(top, bottom - height));
}

/** Where a building should land (a fraction of the stage height) to sit in the middle of the map left above the sheet. */
export function visibleFocusY(stageHeight: number, visibleMapHeight: number): number {
  const y = visibleMapHeight / 2 / stageHeight;
  return Math.min(0.5, Math.max(0.15, y));
}
