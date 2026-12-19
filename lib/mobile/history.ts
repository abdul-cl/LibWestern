/** The history.state key that marks an entry we pushed for an open place (its value is the building id). */
export const PLACE_STATE_KEY = 'lwPlace';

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
