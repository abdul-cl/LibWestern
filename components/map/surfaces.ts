import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ribbons, type Strip } from '@/lib/map/geometry';
import { outlineAround } from '@/lib/map/outline';
import type { CampusArea, CampusData, XZ } from '@/lib/map/types';
import { setTints, tintToBackground } from './fade';
import { footprintShape, toWorld } from './footprint';

// Flat things on the ground, all facing up.

/** How much of the map is left at a point (see lib/map/edgeFade). */
type Presence = (x: number, z: number) => number;

/** Tints a flat surface painted `paint` so that it is the background's colour where none of the map is left. */
export function fadeOut<T extends THREE.BufferGeometry>(geometry: T, paint: string, presence: Presence): T {
  const position = geometry.getAttribute('position');
  const tints = new Uint8Array(position.count * 4);
  const tint = tintToBackground(paint);
  for (let i = 0; i < position.count; i++) tint(tints, i, presence(position.getX(i), position.getZ(i)));
  setTints(geometry, tints);
  return geometry;
}

/** The ground under the whole map and `margin` metres past it, in squares fine enough for its edge to fade smoothly. */
export function groundSheet(bounds: CampusData['bounds'], margin: number, square: number): THREE.BufferGeometry {
  const width = bounds.maxX - bounds.minX + 2 * margin;
  const depth = bounds.maxZ - bounds.minZ + 2 * margin;
  const sheet = toWorld(new THREE.PlaneGeometry(width, depth, Math.ceil(width / square), Math.ceil(depth / square)));
  sheet.deleteAttribute('uv');
  return sheet.translate((bounds.minX + bounds.maxX) / 2, 0, (bounds.minZ + bounds.maxZ) / 2);
}

/** Lawns, water or campus land as one surface, or null if there are none. */
export function areaSurface(areas: readonly CampusArea[]): THREE.BufferGeometry | null {
  if (!areas.length) return null;
  const parts = areas.map(a => {
    const g = toWorld(new THREE.ShapeGeometry(footprintShape(a.ring)));
    g.deleteAttribute('uv');
    return g;
  });
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged;
}

/** Roads and paths as one surface, or null if there are none. */
export function stripSurface({ positions, indices }: Strip): THREE.BufferGeometry | null {
  if (!indices.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const up = new Float32Array(positions.length);
  for (let i = 1; i < up.length; i += 3) up[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(up, 3));
  g.setIndex(indices);
  return g;
}

/** A line `width` metres wide on the ground, `gap` metres outside the walls of a footprint. */
export function outlineSurface(ring: readonly XZ[], gap: number, width: number): THREE.BufferGeometry | null {
  const half = width / 2;
  // Each piece runs on by half the width, which squares off the corner where it meets the next.
  const lines = outlineAround(ring, gap + half).map(([[ax, az], [bx, bz]]) => {
    const length = Math.hypot(bx - ax, bz - az);
    const x = ((bx - ax) / length) * half;
    const z = ((bz - az) / length) * half;
    return { line: [[ax - x, az - z], [bx + x, bz + z]] as XZ[], width };
  });
  return stripSurface(ribbons(lines));
}
