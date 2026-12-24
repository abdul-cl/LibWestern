import * as THREE from 'three';
import { THEME } from '@/lib/map/theme';

// How the scene's surfaces look: an architect's model in matte board, its study buildings painted and the rest left dark.

/** Every solid's finish, on a Lambert material. The offset pushes faces back a touch so outline edges draw cleanly on top. */
export const BOARD = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 } as const;

/** Outline edges show where neighbouring faces meet at more than this angle (degrees). */
export const EDGE_ANGLE = 20;

/** The outlines of the plain campus buildings: a shade lighter than their roofs. */
export const SCENERY_EDGE = new THREE.Color(THEME.buildingEdge).lerp(new THREE.Color(THEME.muted), 0.12);

/** A lightened status colour, relative to the colour itself: the same hue, brighter. */
const LIGHTENED = 1.25;

/** One colour of a study building. */
export interface Paint {
  /** As painted. Its outline edges have this colour too, unlit, so a floor's status reads on the shaded side as well. */
  rest: THREE.Color;
  /** Under the pointer. */
  light: THREE.Color;
}

const paints = new Map<string, Paint>();

/** The paint for a theme or status colour: the few there are, each made once. */
export function paintOf(color: string): Paint {
  let paint = paints.get(color);
  if (!paint) {
    const rest = new THREE.Color(color);
    paint = { rest, light: color === THEME.spot ? new THREE.Color(THEME.spotHover) : rest.clone().multiplyScalar(LIGHTENED) };
    paints.set(color, paint);
  }
  return paint;
}
