/** The phone layout: a narrow window, or a short touch screen (a phone turned sideways). */
export const PHONE_QUERY = '(max-width: 700px), (max-height: 500px) and (pointer: coarse)';

/** The sheet's peek height, in px, and the most of a short stage it may cover. */
export const PEEK_PX = 136;
export const PEEK_MAX_RATIO = 0.4;
/** How much of the stage the sheet covers at half. */
export const HALF_RATIO = 0.55;
/** The strip just above the sheet where Reset view and the attribution ride (10 px up, 44 px tall): edge chips stay above it. */
export const CONTROLS_STRIP_PX = 56;

export type SheetState = 'peek' | 'half' | 'full';

/** The card's visible height in px at each stop. */
export interface SheetStops {
  peek: number;
  half: number;
  full: number;
}

const ORDER: readonly SheetState[] = ['peek', 'half', 'full'];

/**
 * The stops for a sheet scroller `height` px tall. `bottomInset` (the safe area under the home indicator, in px) is added to
 * the peek, so the same header still shows above the indicator; the peek never exceeds the full height.
 */
export function sheetStops(height: number, bottomInset = 0): SheetStops {
  const peek = Math.min(height, Math.round(Math.min(PEEK_PX, height * PEEK_MAX_RATIO) + bottomInset));
  const half = Math.max(peek, Math.round(height * HALF_RATIO));
  return { peek, half, full: height };
}

/** The scroller's scrollTop that shows the card at a stop. */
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

/** Where the handle button takes the sheet: peek to half, half to full, and full back down to half. */
export function handleTarget(state: SheetState): SheetState {
  return state === 'half' ? 'full' : 'half';
}

/** Where a building should land (a fraction of the stage height) to sit in the middle of the map left above the sheet. */
export function visibleFocusY(stageHeight: number, visibleMapHeight: number): number {
  const y = visibleMapHeight / 2 / stageHeight;
  return Math.min(0.5, Math.max(0.15, y));
}
