import * as THREE from 'three';
import { THEME } from '@/lib/map/theme';

// How the scene's surfaces look: an architect's model in matte board, its study buildings painted and the rest left dark.

/** Every solid's finish, on a Lambert material. The offset pushes faces back a touch so outline edges draw cleanly on top. */
export const BOARD = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 } as const;

/** Outline edges show where neighbouring faces meet at more than this angle (degrees). */
export const EDGE_ANGLE = 20;

/** The outlines of the plain campus buildings: a shade lighter than their roofs. */
export const SCENERY_EDGE = new THREE.Color(THEME.buildingEdge).lerp(new THREE.Color(THEME.muted), 0.12);

/** How much brighter a study building is under the pointer: the same hue. */
export const LIGHTENED = 1.25;
/** How much of its colour the lines between its floors and down its corners keep: less than a wall in the shade does, so they are darker on every side. */
export const LINE_SHADE = 0.28;
/** How far the line round its roof, which catches the light, is on the way from its colour to cream. */
export const RIM_TINT = 0.3;

/** What is left of a colour in its dark shade, and the dark that the rest is. */
const HINT = 0.22;
const DARK = new THREE.Color('#37322c');

const paints = new Map<string, THREE.Color>();
const shades = new Map<string, THREE.Color>();

/** A theme or status colour for the scene: the few there are, each made once. Copy it, don't change it. */
export function paintOf(color: string): THREE.Color {
  let paint = paints.get(color);
  if (!paint) paints.set(color, (paint = new THREE.Color(color)));
  return paint;
}

/** The dark shade of such a colour, which still goes with it. Made once too. */
export function shadeOf(color: string): THREE.Color {
  let shade = shades.get(color);
  if (!shade) shades.set(color, (shade = DARK.clone().lerp(paintOf(color), HINT)));
  return shade;
}
