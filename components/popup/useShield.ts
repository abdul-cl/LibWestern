'use client';

import { type RefObject, useEffect } from 'react';

/**
 * Keeps input on the popup from reaching the map: a wheel turn, a press or a touch that starts on it stops there. Only a
 * Ctrl/⌘ + wheel (or trackpad pinch) goes on to the page, whose own guard keeps it from zooming.
 * (React's own onWheel, onPointerDown and onTouchStart do not run inside the popup: React listens above it.)
 */
export function useShield(cardRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) e.stopPropagation();
    };
    const stop = (e: Event) => e.stopPropagation();
    el.addEventListener('wheel', wheel, { passive: true });
    el.addEventListener('pointerdown', stop, { passive: true });
    el.addEventListener('touchstart', stop, { passive: true });
    return () => {
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('pointerdown', stop);
      el.removeEventListener('touchstart', stop);
    };
  }, [cardRef]);
}
