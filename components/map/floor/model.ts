import * as THREE from 'three';
import { heatGrid } from '@/lib/floors/heat';
import type { FloorPlan } from '@/lib/floors/types';
import { extrudeFootprint } from '../footprint';
import { colorOf, HEIGHT, PAINT } from './look';
import { createHeat, paintFloor } from './paint';
import { type Boxes, floorShapes, mapOnto, unitBox, unitDrum } from './shapes';

/** How much of its own colour lit furniture keeps. */
const LIT_KEEPS = 0.25;

function instances(geometry: THREE.BufferGeometry, material: THREE.Material, { count, matrices, colors }: Boxes): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix = new THREE.InstancedBufferAttribute(matrices, 16);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(colors.slice(), 3);
  mesh.frustumCulled = false;
  return mesh;
}

/** Gives some of the boxes their own colours, or the light ones of what is pointed at. */
function light(mesh: THREE.InstancedMesh, { colors }: Boxes, [from, to]: [number, number], lit: boolean): void {
  if (from === to || !mesh.instanceColor) return;
  const { r, g, b } = colorOf(PAINT.lit);
  const bright = [r, g, b];
  const array = mesh.instanceColor.array;
  for (let i = from * 3; i < to * 3; i++) array[i] = lit ? bright[i % 3] + (colors[i] - bright[i % 3]) * LIT_KEEPS : colors[i];
  mesh.instanceColor.needsUpdate = true;
}

/** Every part of a floor is drawn after the veil over the campus (FloorLayer), as see-through things are, so it is never under it. */
export const OVER_VEIL = { transparent: true, fog: false } as const;

export type FloorModel = ReturnType<typeof buildFloor>;

/** Everything a floor is built from, and what frees it. */
export function buildFloor(plan: FloorPlan) {
  const shapes = floorShapes(plan);
  const board = new THREE.MeshLambertMaterial(OVER_VEIL);
  const tinted = new THREE.MeshLambertMaterial({ ...OVER_VEIL, vertexColors: true });
  const paint = paintFloor(plan);
  const top = new THREE.MeshBasicMaterial({ ...OVER_VEIL, map: paint, color: paint ? '#fff' : PAINT.floor, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const side = new THREE.MeshLambertMaterial({ ...OVER_VEIL, color: PAINT.board });
  const rooms = plan.rooms.map(({ eid, ring }) => ({ eid, geometry: extrudeFootprint(ring, undefined, HEIGHT.room), material: new THREE.MeshLambertMaterial(OVER_VEIL) }));
  const paints = [board, tinted, top, side, ...rooms.map(r => r.material)];
  const [box, drum] = [unitBox(), unitDrum()];
  const walls = instances(box, board, shapes.walls);
  const boxes = instances(box, board, shapes.boxes);
  const drums = instances(drum, board, shapes.drums);
  const grid = heatGrid(plan);
  const [w, d] = [grid.cols / grid.perMetre, grid.rows / grid.perMetre];
  const sheet = mapOnto(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(grid.x + w / 2, 0, grid.y + d / 2), { x: grid.x, y: grid.y, width: w, depth: d });
  const heat = createHeat(grid);
  return {
    shapes, top, side, tinted, walls, boxes, drums, rooms, sheet, heat,
    fade(show: number) {
      for (const p of paints) p.opacity = show;
    },
    light(id: string, lit: boolean) {
      const range = shapes.furniture.get(id);
      if (!range) return;
      light(boxes, shapes.boxes, range.boxes, lit);
      light(drums, shapes.drums, range.drums, lit);
    },
    dispose() {
      for (const part of [shapes.board, shapes.masses, ...paints, paint, box, drum, walls, boxes, drums, ...rooms.map(r => r.geometry), sheet, heat]) part?.dispose();
    },
  };
}
