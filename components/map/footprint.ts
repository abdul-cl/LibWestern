import * as THREE from 'three';
import type { XZ } from '@/lib/map/types';

// A THREE.Shape lives in the xy plane and ExtrudeGeometry pushes it along +z. We draw each footprint point (x, z) at
// shape (x, -z) and then rotate the geometry -90 degrees about x, which maps shape (x, y, depth) to world (x, depth, -y):
// x stays east, z stays south (north is -z) and the extrusion points up.
const toShape = ([x, z]: XZ): THREE.Vector2 => new THREE.Vector2(x, -z);

/** A footprint ring (and holes) as a three.js shape, ready for ShapeGeometry or ExtrudeGeometry. */
export function footprintShape(ring: XZ[], holes: XZ[][] = []): THREE.Shape {
  const shape = new THREE.Shape(ring.map(toShape));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(toShape)));
  return shape;
}

/** Turns a shape-space geometry upright into world space (see above). */
export function toWorld<T extends THREE.BufferGeometry>(geometry: T): T {
  return geometry.rotateX(-Math.PI / 2);
}

/**
 * A footprint extruded from the ground (y = 0) to `height`, in world coordinates.
 * Groups follow ExtrudeGeometry: 0 = the floor and roof caps, 1 = the walls.
 */
export function extrudeFootprint(ring: XZ[], holes: XZ[][] | undefined, height: number): THREE.BufferGeometry {
  const geometry = new THREE.ExtrudeGeometry(footprintShape(ring, holes), { depth: height, bevelEnabled: false });
  geometry.deleteAttribute('uv');
  return toWorld(geometry);
}
