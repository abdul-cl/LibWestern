import { TOUCH } from 'three';

/** Props for the map camera controls; `touches` is only set when it overrides the library default. */
export interface ControlSettings {
  zoomToCursor: true;
  screenSpacePanning: false;
  minDistance: number;
  maxDistance: number;
  dampingFactor: number;
  enableRotate: boolean;
  maxPolarAngle: number;
  touches?: { ONE: number; TWO: number };
}

/**
 * Camera control settings for the map. A mouse gets drag-to-pan, right-drag rotation and wheel zoom toward the cursor.
 * A touch screen (coarse pointer) gets one-finger pan and two-finger pinch-zoom + pan, with no rotation, so a pinch can
 * never tilt the map by accident, and a flatter tilt limit.
 */
export function controlSettings(coarse: boolean): ControlSettings {
  const base = {
    zoomToCursor: true,
    screenSpacePanning: false,
    minDistance: 60,
    maxDistance: 2600,
    dampingFactor: 0.08,
  } as const;
  if (!coarse) return { ...base, enableRotate: true, maxPolarAngle: 1.2 };
  return { ...base, enableRotate: false, maxPolarAngle: 1.05, touches: { ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_PAN } };
}
