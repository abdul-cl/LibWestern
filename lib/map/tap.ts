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
