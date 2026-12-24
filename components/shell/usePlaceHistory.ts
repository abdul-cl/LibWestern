'use client';

import { useCallback, useEffect, useRef } from 'react';
import type { PopupEvent } from '@/lib/map/popup';
import { CLOSE_WAIT_MS, closeAction, PLACE_STATE_KEY, syncHistory } from '@/lib/mobile/history';

/** The building id of the history entry we pushed for an open place, if the current entry is one. */
function ourEntry(): string | null {
  const state = window.history.state as Record<string, unknown> | null;
  const id = state?.[PLACE_STATE_KEY];
  return typeof id === 'string' ? id : null;
}

interface Options {
  /** The phone layout is showing. */
  phone: boolean;
  /** The building whose popup or details are open, pinned or as a hover preview. */
  openId: string | null;
  /** The pinned one. */
  pinnedId: string | null;
  send(e: PopupEvent): void;
  /** Opens a place on the phone layout. */
  showPlace(id: string): void;
}

interface PlaceHistory {
  /** Opens a place on the phone layout, once any close still on its way is done. */
  choosePlace(id: string): void;
  /** Closes the open place, on either layout. */
  closePlace(): void;
}

/** Keeps the browser history in step with the open place, so Back closes it on phones. The rules are in lib/mobile/history. */
export function usePlaceHistory({ phone, openId, pinnedId, send, showPlace }: Options): PlaceHistory {
  const openIdRef = useRef<string | null>(null);
  // A close by Back waits for its popstate (see closeAction). Meanwhile a chosen place waits too, as the popstate would
  // close it, and opens once the close is done.
  const closing = useRef(false);
  const queued = useRef<string | null>(null);
  const closingTimer = useRef(0);
  useEffect(() => {
    openIdRef.current = openId;
  });

  const choosePlace = useCallback(
    (id: string) => {
      if (closing.current) {
        queued.current = id;
        return;
      }
      showPlace(id);
    },
    [showPlace],
  );
  // The one way a place closes (Back, an empty-map tap, Esc, the popup's close button). With our history entry on top, Back
  // does it and popstate sends the close; otherwise it closes directly.
  const closePlace = useCallback(() => {
    const action = closeAction(closing.current, openIdRef.current !== null, ourEntry() !== null);
    if (action === 'wait') {
      queued.current = null; // closing again is the latest wish: a place chosen meanwhile stays shut
      return;
    }
    if (action === 'close') {
      send({ type: 'close' });
      return;
    }
    closing.current = true;
    closingTimer.current = window.setTimeout(() => {
      closing.current = false;
      queued.current = null;
    }, CLOSE_WAIT_MS);
    window.history.back();
  }, [send]);
  const choosePlaceRef = useRef(choosePlace);
  useEffect(() => {
    choosePlaceRef.current = choosePlace;
  });
  const phoneRef = useRef(phone);
  useEffect(() => {
    phoneRef.current = phone;
  });
  // A stale entry from before a reload must not reopen an old place (browsers keep history.state across reloads).
  useEffect(() => {
    if (ourEntry() === null) return;
    const rest = { ...(window.history.state as Record<string, unknown>) };
    delete rest[PLACE_STATE_KEY];
    window.history.replaceState(rest, '');
  }, []);
  // Back and Forward: an entry without a place closes any open one; with one (Forward) it opens that place. A close by
  // Back is done here, so closing works again, and a place chosen while it was on its way opens now with a fresh entry.
  useEffect(() => {
    const open = (id: string) => {
      if (phoneRef.current) choosePlaceRef.current(id);
      else send({ type: 'pin', id });
    };
    const onPop = () => {
      window.clearTimeout(closingTimer.current);
      closing.current = false;
      const next = queued.current;
      queued.current = null;
      const id = ourEntry();
      if (id === null) send({ type: 'close' });
      else open(id);
      if (next !== null) open(next);
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.clearTimeout(closingTimer.current);
    };
  }, [send]);
  // On phones an open place has a history entry, so Back closes it (see syncHistory).
  const prevOpen = useRef<string | null>(null);
  const lastPhone = useRef(phone);
  useEffect(() => {
    const crossed = lastPhone.current !== phone;
    lastPhone.current = phone;
    const prev = prevOpen.current;
    prevOpen.current = pinnedId;
    const action = syncHistory({ phone, crossed, prevOpen: prev, open: pinnedId, top: ourEntry() });
    if (action === 'none') return;
    if (action === 'back') {
      window.history.back();
      return;
    }
    const state = { ...(window.history.state as Record<string, unknown> | null), [PLACE_STATE_KEY]: pinnedId };
    if (action === 'push') window.history.pushState(state, '');
    else window.history.replaceState(state, '');
  }, [pinnedId, phone]);

  return { choosePlace, closePlace };
}
