'use client';

import { useEffect } from 'react';

/**
 * Stops the browser zooming the page: Ctrl/Cmd + wheel (which is also how a trackpad pinch arrives) and Safari's
 * gesture events. The map handles those itself. Plain wheel scrolling and keyboard zoom are left alone.
 */
export function usePreventPageZoom(): void {
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) e.preventDefault();
    };
    const onGesture = (e: Event) => e.preventDefault();
    const gestures = ['gesturestart', 'gesturechange', 'gestureend'];
    window.addEventListener('wheel', onWheel, { passive: false });
    for (const g of gestures) document.addEventListener(g, onGesture);
    return () => {
      window.removeEventListener('wheel', onWheel);
      for (const g of gestures) document.removeEventListener(g, onGesture);
    };
  }, []);
}
