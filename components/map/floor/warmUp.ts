import * as THREE from 'three';
import type { FloorPlan } from '@/lib/floors/types';
import { buildFloor } from './model';

/** A floor with one of everything, which takes every shader a real one does. */
const SAMPLE: FloorPlan = {
  floor: 'Sample',
  basis: 'sketch',
  outline: [[0, 0], [4, 0], [4, 4], [0, 4]],
  walls: [[2, 0, 2, 4]],
  blocks: [{ kind: 'solid', ring: [[0, 0], [1, 0], [1, 1]] }],
  areas: [{ id: 'table', name: 'Table', seating: 'tables', pieces: [['round', 1, 2.5, 0, 1, 1, 2]] }],
  rooms: [{ eid: 0, ring: [[2, 0], [4, 0], [4, 2]] }],
  sources: [],
};

const warm = new WeakSet<THREE.WebGLRenderer>();

/**
 * Has the graphics driver compile what draws a floor (and the veil under it) while the reader is still choosing one. It
 * does so in the background, as long as nobody waits for it. Left until a floor is first drawn, that takes a fifth of a
 * second just when it should start to move. The sample is never disposed of: three.js drops a shader along with the last
 * thing that used it.
 */
export function warmUp(gl: THREE.WebGLRenderer, camera: THREE.Camera, scene: THREE.Scene, veil: THREE.Object3D | null): void {
  if (warm.has(gl)) return;
  warm.add(gl);
  const { shapes, top, side, tinted, walls, boxes, drums, rooms, sheet, heat } = buildFloor(SAMPLE);
  const sample = new THREE.Group().add(
    new THREE.Mesh(shapes.board, [top, side]),
    new THREE.Mesh(sheet, heat.material),
    new THREE.Mesh(shapes.masses ?? undefined, tinted),
    walls,
    boxes,
    drums,
    ...rooms.map(r => new THREE.Mesh(r.geometry, r.material)),
  );
  for (const part of [sample, veil]) if (part) gl.compile(part, camera, scene);
}
