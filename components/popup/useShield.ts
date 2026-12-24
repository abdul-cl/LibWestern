'use client';

import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react';

/**
 * Keeps input on the popup from reaching the map: a wheel turn, a press or a touch that starts on it stops there. Only a
 * Ctrl/⌘ + wheel (or trackpad pinch) goes on to the page, whose own guard keeps it from zooming. `onPress` hears of
 * every press. (React's own onWheel, onPointerDown and onTouchStart do not run inside the popup: React listens above it.)
 */
export function useShield(cardRef: RefObject<HTMLElement | null>, onPress: () => void): void {
  const press = useRef(onPress);
  useLayoutEffect(() => {
    press.current = onPress;
  });
  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) e.stopPropagation();
    };
    const down = (e: PointerEvent) => {
      e.stopPropagation();
      press.current();
    };
    const touch = (e: TouchEvent) => e.stopPropagation();
    el.addEventListener('wheel', wheel, { passive: true });
    el.addEventListener('pointerdown', down, { passive: true });
    el.addEventListener('touchstart', touch, { passive: true });
    return () => {
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('touchstart', touch);
    };
  }, [cardRef]);
}
