import type { CampusData } from './types';

/** Width (m) of the band inside the data's bounds across which the map dissolves into the background. */
export const FADE_BAND = 260;

/**
 * How much of the map is left at a point: 1 inside `bounds`, easing to 0 at their edge with the corners rounded off, so
 * the map ends in a soft vignette and not at the straight cut where its data stops.
 */
export function mapPresence(bounds: CampusData['bounds']): (x: number, z: number) => number {
  return (x, z) => {
    const dx = Math.max(0, FADE_BAND - Math.min(x - bounds.minX, bounds.maxX - x));
    const dz = Math.max(0, FADE_BAND - Math.min(z - bounds.minZ, bounds.maxZ - z));
    const gone = Math.min(1, Math.hypot(dx, dz) / FADE_BAND);
    return 1 - gone * gone * (3 - 2 * gone);
  };
}
