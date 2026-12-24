import type * as THREE from 'three';

// The scene's light: a warm afternoon sun from the west-south-west, so the south and east walls the opening camera looks at
// split into lit and shaded faces, over a cooler sky, and the warm light the ground throws back at the walls. There is no
// tone mapping, and on a roof sun and sky add up to nearly plain white, so a status roof is the colour the key gives it.

export const SUN_COLOR = '#ffefd7';
export const SUN_INTENSITY = 2.75;
export const SKY = '#ebf1f7';
export const BOUNCE = '#fff1df';
export const SKY_INTENSITY = 1.32;

const SUN_BEARING = (235 * Math.PI) / 180; // compass bearing the light comes from
const SUN_ELEVATION = (48 * Math.PI) / 180;
const SUN_DISTANCE = 1800;
export const SUN_POSITION: [number, number, number] = [
  Math.sin(SUN_BEARING) * Math.cos(SUN_ELEVATION) * SUN_DISTANCE, // east
  Math.sin(SUN_ELEVATION) * SUN_DISTANCE,
  -Math.cos(SUN_BEARING) * Math.cos(SUN_ELEVATION) * SUN_DISTANCE, // south (bearing 0 = north = -z)
];

/** Shadows reach this far from Weldon (m), across the ground. */
const SHADOW_REACH = 1600;
/** The tallest roofs stand this far above the ground in the sun's view (m). */
const ROOFS = 40;

/** Points a shadow's camera at the campus and its neighbourhood. */
export function fitShadow(shadow: THREE.DirectionalLightShadow): void {
  // The sun sees the ground at a slant, so the same reach is shorter up its view: fitting that makes finer shadows.
  const rise = SHADOW_REACH * Math.sin(SUN_ELEVATION) + ROOFS;
  Object.assign(shadow.camera, { left: -SHADOW_REACH, right: SHADOW_REACH, top: rise, bottom: -rise, near: 10, far: SUN_DISTANCE * 2.2 });
  shadow.camera.updateProjectionMatrix();
}
