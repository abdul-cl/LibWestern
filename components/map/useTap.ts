'use client';

import { type PointerEvent as ReactPointerEvent, useCallback, useEffect, useRef } from 'react';
import { TAP_SLOP } from './SpotBuilding';

/** A press that lasts longer than this is a hold or a drag, not a tap. */
export const TAP_MS = 500;

interface Press {
  pointerId: number;
  x: number;
  y: number;
  at: number;
}

/**
 * Tap detection for DOM controls that sit inside the map stage (pills, edge pointers). The map controls capture the
 * pointer on the stage at pointerdown, so these elements never get their own `click` or `pointerup`; the tap is
 * detected here instead: pointerdown on the element, then a pointerup (listened for on the window) within TAP_SLOP
 * pixels and TAP_MS. The pointerdown still bubbles, so a drag that starts on the element pans the map as usual.
 * Returns the `onPointerDown` to put on the element.
 */
export function useTap(onTap: () => void): (e: ReactPointerEvent<HTMLElement>) => void {
  const latest = useRef(onTap);
  useEffect(() => {
    latest.current = onTap;
  });
  const press = useRef<Press | null>(null);
  const cleanup = useRef<(() => void) | null>(null);
  useEffect(() => () => cleanup.current?.(), []);

  return useCallback((e: ReactPointerEvent<HTMLElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    cleanup.current?.();
    press.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp };
    const stop = () => {
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('pointerdown', other);
      press.current = null;
      cleanup.current = null;
    };
    const up = (ev: PointerEvent) => {
      const p = press.current;
      if (!p || ev.pointerId !== p.pointerId) return;
      const near = Math.hypot(ev.clientX - p.x, ev.clientY - p.y) <= TAP_SLOP;
      const quick = ev.timeStamp - p.at <= TAP_MS;
      stop();
      if (near && quick) latest.current();
    };
    const cancel = (ev: PointerEvent) => {
      if (ev.pointerId === press.current?.pointerId) stop();
    };
    // A second finger down makes it a pinch, not a tap.
    const other = (ev: PointerEvent) => {
      if (ev.pointerId !== press.current?.pointerId) stop();
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('pointerdown', other);
    cleanup.current = stop;
  }, []);
}
