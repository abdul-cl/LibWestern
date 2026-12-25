'use client';

import { useSyncExternalStore } from 'react';
import { PHONE_QUERY, SHEET_BESIDE_QUERY } from '@/lib/mobile/layout';

/** A media query as a store. Made once, so a render never subscribes afresh. */
function mediaStore(query: string) {
  return {
    subscribe(notify: () => void) {
      const mq = window.matchMedia(query);
      mq.addEventListener('change', notify);
      return () => mq.removeEventListener('change', notify);
    },
    matches: () => window.matchMedia(query).matches,
  };
}

const phone = mediaStore(PHONE_QUERY);
const beside = mediaStore(SHEET_BESIDE_QUERY);
const onServer = () => false;

/** True in the phone layout, following changes (rotating, resizing). False on the server. */
export function usePhoneLayout(): boolean {
  return useSyncExternalStore(phone.subscribe, phone.matches, onServer);
}

/** True where the phone layout has its sheet beside the map, following changes. False on the server. */
export function useSheetBeside(): boolean {
  return useSyncExternalStore(beside.subscribe, beside.matches, onServer);
}
