/** The history.state key that marks an entry we pushed for an open place (its value is the building id). */
export const PLACE_STATE_KEY = 'lwPlace';

/** The building the entry with this state stands for, if it is one we pushed. */
function placeOf(state: unknown): string | null {
  const id = (state as Record<string, unknown> | null)?.[PLACE_STATE_KEY];
  return typeof id === 'string' ? id : null;
}

export type HistoryAction = 'push' | 'replace' | 'back' | 'none';

/**
 * What puts the history in step with the page. `top`: the place the current entry stands for. `open`: the one the page
 * shows. Only phones give a place an entry, but one that has it leaves it when it closes, on either layout.
 */
export function historyAction(top: string | null, open: string | null, phone: boolean): HistoryAction {
  if (top === open) return 'none';
  if (open === null) return 'back';
  if (!phone) return 'none';
  return top === null ? 'push' : 'replace';
}

/** What Back and Forward do to the page. */
interface Page {
  open(id: string): void;
  close(): void;
}

export interface PlaceHistory {
  /** The page shows this place now (null: none), on a phone or not. */
  follow(open: string | null, phone: boolean): void;
  /** The browser has moved to another entry (popstate). */
  moved(): void;
}

/**
 * Keeps the browser history in step with the open place, so Back closes it on phones. The page leads: a place opens and
 * closes at once, and the history follows. Only when the reader goes Back or Forward does the page follow the history.
 */
export function createPlaceHistory(history: Pick<History, 'state' | 'pushState' | 'replaceState' | 'back'>, page: Page): PlaceHistory {
  let open: string | null = null;
  let phone = false;
  let started = false;
  // A Back of ours is on its way. It lands in its own time, sometimes long after, and until then the entry it leaves is
  // still the current one.
  let leaving = false;

  /** The current entry's state, standing for `id` instead. The router keeps its own state in there too. */
  const stateFor = (id: string | null) => {
    const state = { ...(history.state as Record<string, unknown> | null) };
    if (id === null) delete state[PLACE_STATE_KEY];
    else state[PLACE_STATE_KEY] = id;
    return state;
  };

  const sync = () => {
    const top = placeOf(history.state);
    // A second Back could leave the site, and an entry pushed now is one the first would take away again.
    if (leaving && top !== null) return;
    leaving = false;
    const action = historyAction(top, open, phone);
    if (action === 'push') history.pushState(stateFor(open), '');
    else if (action === 'replace') history.replaceState(stateFor(open), '');
    else if (action === 'back') {
      leaving = true;
      history.back();
    }
  };

  return {
    follow(nowOpen, onPhone) {
      open = nowOpen;
      phone = onPhone;
      if (!started) {
        started = true;
        // Browsers keep an entry's state across a reload, but the place that was open then is not open now.
        const top = placeOf(history.state);
        if (top !== null && top !== open) history.replaceState(stateFor(null), '');
      }
      sync();
    },
    moved() {
      if (leaving) {
        sync();
        return;
      }
      const top = placeOf(history.state);
      if (top === open) return;
      if (top === null) page.close();
      else page.open(top);
    },
  };
}
