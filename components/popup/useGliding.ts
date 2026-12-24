'use client';

import { useLayoutEffect, useState } from 'react';
import type { AnchorStore } from '@/lib/map/anchors';

/**
 * A building moving slower than this (px/ms) has as good as landed. Glides ease out, so what is left of one is in
 * proportion to its speed: about 12 px here, covered while the popup is still fading in.
 */
const SETTLED_SPEED = 0.12;
/** A building that has not moved for this long (ms) is in place: it was there already, or its glide was cut short. */
export const GLIDE_QUIET_MS = 150;
/** The longest the popup stays away (ms), or a reader who goes on dragging the map would never see it. */
export const GLIDE_LONGEST_MS = 900;
/** The most one frame counts toward those (ms): a page too busy to draw has not been still, it has yet to move. */
const FRAME_MAX_MS = 50;

/** Calls `onSettled` once the camera glide that is starting has brought building `id` into place. Returns the undo. */
export function watchGlide(anchors: AnchorStore, id: string, onSettled: () => void): () => void {
  const from = anchors.getAnchor(id);
  let x = from?.x ?? 0;
  let y = from?.y ?? 0;
  let seenAt = performance.now();
  // Only a building seen moving can be seen slowing down.
  let moving = false;
  let frameAt = seenAt;
  let still = 0;
  let waited = 0;

  const unsubscribe = anchors.subscribe(() => {
    const anchor = anchors.getAnchor(id);
    if (!anchor) return;
    const now = performance.now();
    const speed = Math.hypot(anchor.x - x, anchor.y - y) / Math.max(1, now - seenAt);
    x = anchor.x;
    y = anchor.y;
    seenAt = now;
    if (speed > SETTLED_SPEED) {
      moving = true;
      still = 0;
    } else if (moving) {
      settle();
    }
  });
  // The anchors fall silent when nothing moves, so stillness has to be looked for.
  const frame = () => {
    const now = performance.now();
    const passed = Math.min(now - frameAt, FRAME_MAX_MS);
    frameAt = now;
    still += passed;
    waited += passed;
    if (still >= GLIDE_QUIET_MS || waited >= GLIDE_LONGEST_MS) settle();
    else request = requestAnimationFrame(frame);
  };
  let request = requestAnimationFrame(frame);

  function stop() {
    unsubscribe();
    cancelAnimationFrame(request);
  }
  function settle() {
    stop();
    onSettled();
  }
  return stop;
}

/**
 * Whether a camera glide is still bringing the popup's building into place. `glideTo` becoming a number, or another
 * one, is a glide starting; that can also happen to a popup that is already open (a preview whose building is tapped).
 */
export function useGliding(anchors: AnchorStore, id: string, glideTo: number | null): boolean {
  const [glide, setGlide] = useState({ to: glideTo, settled: false });
  if (glide.to !== glideTo) setGlide({ to: glideTo, settled: false });
  const gliding = glideTo !== null && !glide.settled;
  useLayoutEffect(() => {
    if (gliding) return watchGlide(anchors, id, () => setGlide({ to: glideTo, settled: true }));
  }, [anchors, id, glideTo, gliding]);
  return gliding;
}
