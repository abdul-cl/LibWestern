import * as THREE from 'three';
import type { XZ } from '@/lib/map/types';
import { setTints, tintToBackground } from './fade';

// The campus's thousands of plain blocks as one mesh. Extruding each footprint and merging the results takes three times as
// long and twice the vertices, and this happens as the page opens.

/** One plain block standing on the ground. */
export interface Mass {
  ring: XZ[];
  holes?: XZ[][];
  height: number;
  /** How much of the map is left where it stands (see lib/map/edgeFade): 1 keeps its colour, 0 is the background's. */
  left: number;
}

const toVectors = (ring: XZ[]): THREE.Vector2[] => ring.map(([x, z]) => new THREE.Vector2(x, z));

/**
 * The roofs and walls of `masses`, lit flat and painted `paint` (for a material of that colour with `vertexColors`).
 * They have no undersides: the ground hides those.
 */
export function massing(masses: readonly Mass[], paint: THREE.ColorRepresentation): THREE.BufferGeometry {
  const shells = masses.map(({ ring, holes = [], height, left }) => {
    const rings = [toVectors(ring), ...holes.map(toVectors)];
    const points = rings.flat();
    return { rings, points, height, left, roof: THREE.ShapeUtils.triangulateShape(rings[0], rings.slice(1)) };
  });
  // A roof vertex for each point, and four wall vertices for the edge that starts there.
  const vertices = shells.reduce((n, s) => n + s.points.length * 5, 0);
  const corners = shells.reduce((n, s) => n + s.roof.length * 3 + s.points.length * 6, 0);
  const position = new Float32Array(vertices * 3);
  const normal = new Float32Array(vertices * 3);
  const tints = new Uint8Array(vertices * 4);
  const index = new Uint32Array(corners);
  const tint = tintToBackground(paint);
  let v = 0;
  let i = 0;
  const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, left: number) => {
    const at = v * 3;
    position[at] = x;
    position[at + 1] = y;
    position[at + 2] = z;
    normal[at] = nx;
    normal[at + 1] = ny;
    normal[at + 2] = nz;
    tint(tints, v, left);
    v++;
  };
  const face = (a: number, b: number, c: number) => {
    index[i] = a;
    index[i + 1] = b;
    index[i + 2] = c;
    i += 3;
  };

  for (const { rings, points, height, left, roof } of shells) {
    const base = v;
    for (const { x, y: z } of points) put(x, height, z, 0, 1, 0, left);
    for (const [a, b, c] of roof) {
      const up = (points[b].y - points[a].y) * (points[c].x - points[a].x) - (points[b].x - points[a].x) * (points[c].y - points[a].y) > 0;
      face(base + a, base + (up ? b : c), base + (up ? c : b));
    }
    rings.forEach((ring, r) => {
      // Outwards is right of the way a counter-clockwise ring runs, and into the courtyard for a hole.
      const side = THREE.ShapeUtils.isClockWise(ring) === (r === 0) ? -1 : 1;
      for (let k = 0; k < ring.length; k++) {
        const a = ring[k];
        const b = ring[(k + 1) % ring.length];
        const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const nx = (side * (b.y - a.y)) / length;
        const nz = (side * (a.x - b.x)) / length;
        const foot = v;
        put(a.x, 0, a.y, nx, 0, nz, left);
        put(b.x, 0, b.y, nx, 0, nz, left);
        put(b.x, height, b.y, nx, 0, nz, left);
        put(a.x, height, a.y, nx, 0, nz, left);
        face(foot, foot + (side > 0 ? 2 : 1), foot + (side > 0 ? 1 : 2));
        face(foot, foot + (side > 0 ? 3 : 2), foot + (side > 0 ? 2 : 3));
      }
    });
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  setTints(geometry, tints);
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  return geometry;
}

/**
 * The outlines of `masses`, painted `paint`, for line segments: round each roof, and up every corner that turns by more
 * than `angle` degrees.
 */
export function massingEdges(masses: readonly Mass[], paint: THREE.ColorRepresentation, angle: number): THREE.BufferGeometry {
  const straight = Math.cos((angle * Math.PI) / 180);
  const lines: number[] = [];
  const presence: number[] = [];
  for (const { ring, holes = [], height, left } of masses) {
    for (const loop of [ring, ...holes]) {
      for (let k = 0; k < loop.length; k++) {
        const [px, pz] = loop[(k + loop.length - 1) % loop.length];
        const [x, z] = loop[k];
        const [nx, nz] = loop[(k + 1) % loop.length];
        lines.push(x, height, z, nx, height, nz);
        const turn = ((x - px) * (nx - x) + (z - pz) * (nz - z)) / (Math.hypot(x - px, z - pz) * Math.hypot(nx - x, nz - z) || 1);
        if (turn < straight) lines.push(x, 0, z, x, height, z);
      }
    }
    while (presence.length < lines.length / 3) presence.push(left);
  }
  const tints = new Uint8Array(presence.length * 4);
  const tint = tintToBackground(paint);
  presence.forEach((left, vertex) => tint(tints, vertex, left));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  setTints(geometry, tints);
  return geometry;
}
