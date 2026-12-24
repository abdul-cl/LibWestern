import * as THREE from 'three';
import { THEME } from '@/lib/map/theme';

// Shared material settings and derived colours for the scene: a matte, warm architect's model.

/** Matte model-board finish. The polygon offset pushes faces back a touch so outline edges draw cleanly on top. */
export const MODEL_FINISH = { roughness: 0.92, metalness: 0, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 } as const;

/** Spot buildings: the same matte board, a little smoother so the warm light rolls off them. */
export const SPOT_FINISH = { roughness: 0.78, metalness: 0, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 } as const;

/** The plain buildings' finish, on a Lambert material: fully matte. The polygon offset does the same for them. */
export const BOARD = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 } as const;

/** Outline edges show where neighbouring faces meet at more than this angle (degrees). */
export const EDGE_ANGLE = 20;

/** Emissive intensity of spot buildings at rest (a faint inner light) and the extra added at full hover. */
export const GLOW_REST = 0.06;
export const GLOW_HOVER = 0.32;

export const SAND = new THREE.Color(THEME.spot);
export const SAND_HOVER = new THREE.Color(THEME.spotHover);
/** Outline of a sand building: the sand in shadow. */
export const SAND_EDGE = new THREE.Color(THEME.spot).multiplyScalar(0.55);
/** The outlines of the plain campus buildings: a shade lighter than their roofs. */
export const SCENERY_EDGE = new THREE.Color(THEME.buildingEdge).lerp(new THREE.Color(THEME.muted), 0.12);
