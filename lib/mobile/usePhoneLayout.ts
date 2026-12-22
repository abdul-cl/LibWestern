'use client';

import { useSyncExternalStore } from 'react';
import { PHONE_QUERY } from '@/lib/mobile/layout';

/** True in the phone layout, following changes (rotating, resizing). False on the server. */
export function usePhoneLayout(): boolean {
  return useSyncExternalStore(
    notify => {
      const mq = window.matchMedia(PHONE_QUERY);
      mq.addEventListener('change', notify);
      return () => mq.removeEventListener('change', notify);
    },
    () => window.matchMedia(PHONE_QUERY).matches,
    () => false,
  );
}
