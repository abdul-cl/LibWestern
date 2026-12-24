'use client';

import { type RefObject, useEffect, useRef } from 'react';
import type { PlaceBrowserHandle } from '@/components/mobile/PlaceBrowser';

/**
 * On phones, focus follows the place: its name when it opens, its row (or, if search has filtered that out, the list's
 * title) when the list comes back. Never the search field: that could open the keyboard unasked.
 */
export function usePlaceFocus(openId: string | null, phone: boolean, browser: RefObject<PlaceBrowserHandle | null>): void {
  const phoneRef = useRef(phone);
  useEffect(() => {
    phoneRef.current = phone;
  });
  const prevFocus = useRef<string | null>(null);
  useEffect(() => {
    const prev = prevFocus.current;
    prevFocus.current = openId;
    if (!phoneRef.current || prev === openId) return;
    if (openId !== null) {
      const body = document.querySelector<HTMLElement>('.psheet__body');
      if (body) body.scrollTop = 0;
      document.querySelector<HTMLElement>('[data-place-title]')?.focus({ preventScroll: true });
      return;
    }
    if (prev === null || !browser.current?.focusRow(prev)) browser.current?.focusTitle();
  }, [openId, browser]);
}
