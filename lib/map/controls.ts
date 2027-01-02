import { TOUCH } from 'three';

/**
 * Settings for the map camera controls (three's MapControls), applied in place whenever the input kind changes. Both
 * kinds set every field, so switching from one to the other leaves no setting of the first behind.
 */
export interface ControlSettings {
  enableDamping: true;
  dampingFactor: number;
  zoomToCursor: true;
  screenSpacePanning: false;
  minDistance: number;
  maxDistance: number;
  enableRotate: boolean;
  maxPolarAngle: number;
  touches: { ONE: TOUCH; TWO: TOUCH };
}

/**
 * How near and how far the camera goes from what it looks at (m), with nothing but the campus on the map. At its nearest a
 * building fills the screen, and the camera is above every roof on campus, however low it looks from.
 */
export const MAP_DISTANCE = { min: 120, max: 2600 } as const;

/**
 * Camera control settings for the map. A mouse gets drag-to-pan, right-drag rotation and wheel zoom toward the cursor
 * (two fingers on a touch screen keep the library default, pinch-zoom + rotate). A touch screen (coarse pointer) gets
 * one-finger pan and two-finger pinch-zoom toward the fingers + pan, with no rotation, so a pinch can never tilt the map
 * by accident, and a flatter tilt limit.
 */
export function controlSettings(coarse: boolean): ControlSettings {
  const base = {
    enableDamping: true,
    dampingFactor: 0.08,
    zoomToCursor: true,
    screenSpacePanning: false,
    minDistance: MAP_DISTANCE.min,
    maxDistance: MAP_DISTANCE.max,
  } as const;
  if (!coarse) return { ...base, enableRotate: true, maxPolarAngle: 1.2, touches: { ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_ROTATE } };
  return { ...base, enableRotate: false, maxPolarAngle: 1.05, touches: { ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_PAN } };
}
