/** The history.state key that marks an entry we pushed for an open place (its value is the building id). */
export const PLACE_STATE_KEY = 'lwPlace';

/** How long a close by Back waits for its popstate before closing works again (a lost popstate must not block it). */
export const CLOSE_WAIT_MS = 500;

export type HistoryAction = 'push' | 'replace' | 'back' | 'none';

/**
 * What the browser history should do when the open place goes from `prevOpen` to `nextOpen`. `topIsOurs`: the current
 * history entry is one we pushed for a place, so it can be replaced, or left with Back.
 */
export function historyAction(prevOpen: string | null, nextOpen: string | null, topIsOurs: boolean): HistoryAction {
  if (prevOpen === nextOpen) return 'none';
  if (nextOpen === null) return topIsOurs ? 'back' : 'none';
  if (prevOpen === null) return 'push';
  return topIsOurs ? 'replace' : 'push';
}

export interface HistorySync {
  /** The phone layout is showing. */
  phone: boolean;
  /** The window has just crossed the phone breakpoint (either way). */
  crossed: boolean;
  /** The pinned place at the last sync, on either layout. */
  prevOpen: string | null;
  /** The pinned place now. */
  open: string | null;
  /** The place the top history entry names, if that entry is ours. */
  top: string | null;
}

/**
 * What the history should do after the pinned place or the layout changed. Only phones push, replace and go back. When
 * the top entry already names the place (popstate brought it here, or the window crossed into the phone layout with our
 * entry still on top) there is nothing to do. Just after a crossing the history knows the place on the top entry, not
 * the one open before it (desktop never touches the history), so that is where it goes from.
 */
export function syncHistory({ phone, crossed, prevOpen, open, top }: HistorySync): HistoryAction {
  if (!phone || top === open) return 'none';
  return historyAction(crossed ? top : prevOpen, open, top !== null);
}

export type CloseAction = 'back' | 'close' | 'wait';

/**
 * How a place closes. With a place open and our entry on top, Back closes it (its popstate sends the close); otherwise it
 * closes directly. While an earlier Back is still on its way (`closing`), a close waits for it: a second Back could leave
 * the site.
 */
export function closeAction(closing: boolean, open: boolean, topIsOurs: boolean): CloseAction {
  if (closing) return 'wait';
  return open && topIsOurs ? 'back' : 'close';
}
