import * as THREE from 'three';
import { THEME } from '@/lib/map/theme';

// Vertex tints that dissolve a surface into the background where the map ends (see lib/map/edgeFade). They are worked out
// once, when a geometry is built, and multiply its material's colour. Four bytes per vertex: three would do, but GPUs
// want them padded.

/** Writes one vertex's tint, for a place where `left` (1 to 0) of the map is left. */
export type Tint = (tints: Uint8Array, vertex: number, left: number) => void;

/** The tints that take a surface of colour `paint` all the way to the background. */
export function tintToBackground(paint: THREE.ColorRepresentation): Tint {
  const from = new THREE.Color(paint);
  const to = new THREE.Color(THEME.bg);
  const r = to.r / from.r;
  const g = to.g / from.g;
  const b = to.b / from.b;
  return (tints, vertex, left) => {
    const at = vertex * 4;
    tints[at] = Math.round(255 * (r + (1 - r) * left));
    tints[at + 1] = Math.round(255 * (g + (1 - g) * left));
    tints[at + 2] = Math.round(255 * (b + (1 - b) * left));
    tints[at + 3] = 255;
  };
}

/** Attaches tints to `geometry`, for a material with `vertexColors`. */
export function setTints(geometry: THREE.BufferGeometry, tints: Uint8Array): void {
  geometry.setAttribute('color', new THREE.BufferAttribute(tints, 4, true));
}
