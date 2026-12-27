'use client';

import { type RefObject, useEffect, useRef } from 'react';
import type { PlaceBrowserHandle } from '@/components/mobile/PlaceBrowser';
import { type TapWatch, watchTaps } from '@/lib/mobile/taps';
import { moveFocus } from '@/lib/moveFocus';

/**
 * On phones, focus follows the place: its name when it opens, its row (or, if search has filtered that out, the list's
 * title) when the list comes back. Never the search field: that could open the keyboard unasked. It moves without
 * scrolling anything, and only once the tap that opened or closed the place has fully finished: a tap on a map label
 * chooses its place before then, and the browser would take the focus back to the label.
 */
export function usePlaceFocus(openId: string | null, phone: boolean, browser: RefObject<PlaceBrowserHandle | null>): void {
  const taps = useRef<TapWatch | null>(null);
  useEffect(() => {
    const mine = watchTaps(window);
    taps.current = mine;
    return mine.stop;
  }, []);

  const last = useRef<string | null>(null);
  useEffect(() => {
    const prev = last.current;
    last.current = openId;
    if (!phone || prev === openId) return;
    return taps.current?.afterTap(() => {
      if (openId !== null) moveFocus(document.querySelector<HTMLElement>('[data-place-title]'));
      else if (prev === null || !browser.current?.focusRow(prev)) browser.current?.focusTitle();
    });
  }, [openId, phone, browser]);
}
