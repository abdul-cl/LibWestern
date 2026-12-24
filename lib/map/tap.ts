import type { Box } from './anchors';

/** Pixels a press may travel and still count as a tap. A finger drifts more than a mouse. */
export const TAP_SLOP_MOUSE = 4;
export const TAP_SLOP_TOUCH = 10;
/** A press longer than this (ms) is a hold or a drag, not a tap. */
export const TAP_MAX_MS = 500;

interface Sample {
  x: number;
  y: number;
  t: number;
}

export function tapSlop(pointerType: string): number {
  return pointerType === 'touch' ? TAP_SLOP_TOUCH : TAP_SLOP_MOUSE;
}

/** Whether a press at `down` released at `up` was a tap. */
export function isTap(down: Sample, up: Sample, pointerType: string): boolean {
  return Math.hypot(up.x - down.x, up.y - down.y) <= tapSlop(pointerType) && up.t - down.t <= TAP_MAX_MS;
}

/** Index of the box nearest to a point (0 px away when it is inside), the first of equals; -1 when there are none. */
export function nearestBox(x: number, y: number, boxes: ReadonlyArray<Readonly<Box>>): number {
  let nearest = -1;
  let least = Infinity;
  boxes.forEach((b, i) => {
    const away = Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom));
    if (away >= least) return;
    least = away;
    nearest = i;
  });
  return nearest;
}
