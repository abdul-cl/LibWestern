'use client';

import { type PointerEvent as ReactPointerEvent, useCallback, useEffect, useRef } from 'react';
import { isTap } from '@/lib/map/tap';

/** The click that follows a tap is looked for this long (ms) before giving up. */
const ECHO_WINDOW_MS = 500;

interface Press {
  pointerId: number;
  x: number;
  y: number;
  at: number;
  type: string;
}

/**
 * The real guard against a tap also clicking the map: do not remove it. The click that follows a tap reaches the stage
 * (the map controls captured the pointer there, so the browser sends the click to the stage itself, for a mouse and a
 * finger alike), and R3F's native click listener on the stage would read it as a click on whatever is behind the pill
 * or chip: the building there, or empty map, which closes the popup. A stopPropagation in the element's React onClick
 * cannot prevent that: the element does not get that click, and React handles clicks at the root, after the stage's
 * native listener has run. So stop that one click on the window in the capture phase, before anything else sees it;
 * give up after ECHO_WINDOW_MS if none comes (a long press, a cancelled gesture).
 */
function swallowNextClick(): void {
  const stop = (e: Event) => {
    e.stopPropagation();
    e.stopImmediatePropagation();
    done();
  };
  const timer = window.setTimeout(() => done(), ECHO_WINDOW_MS);
  function done() {
    window.clearTimeout(timer);
    window.removeEventListener('click', stop, true);
  }
  window.addEventListener('click', stop, true);
}

/**
 * Tap detection for DOM controls that sit inside the map stage (pills, edge pointers). The map controls (three's
 * MapControls) capture the pointer on the stage at pointerdown, so these elements never get their own `pointerup`, and
 * their `click` cannot be relied on; the tap is detected here instead: pointerdown on the element, then a pointerup
 * (listened for on the window, which the captured events still bubble to) within the tap slop and time limit
 * (lib/map/tap). After a tap, swallowNextClick keeps its click from reaching the 3D scene. The pointerdown still
 * bubbles to the stage, so a drag that starts on the element pans the map as usual.
 * `onTap` gets the tap's pointer type ('touch', 'mouse' or 'pen'). Returns the `onPointerDown` to put on the element.
 */
export function useTap(onTap: (pointerType: string) => void): (e: ReactPointerEvent<HTMLElement>) => void {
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
    press.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, type: e.pointerType };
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
      const tapped = isTap({ x: p.x, y: p.y, t: p.at }, { x: ev.clientX, y: ev.clientY, t: ev.timeStamp }, p.type);
      stop();
      if (!tapped) return;
      swallowNextClick();
      latest.current(p.type);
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
