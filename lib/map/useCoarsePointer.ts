'use client';

import { useSyncExternalStore } from 'react';

const COARSE = '(pointer: coarse)';

function subscribe(notify: () => void): () => void {
  const mq = window.matchMedia(COARSE);
  mq.addEventListener('change', notify);
  return () => mq.removeEventListener('change', notify);
}

/** True on a touch screen, following changes (a tablet docked to a mouse, devtools device mode). */
export function useCoarsePointer(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(COARSE).matches,
    () => false,
  );
}
