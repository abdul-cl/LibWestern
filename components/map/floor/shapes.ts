import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxesOf } from '@/lib/floors/pieces';
import type { FloorPlan, PlanBlock, Wall, XY } from '@/lib/floors/types';
import { extrudeFootprint } from '../footprint';
import { colorOf, HEIGHT, PAINT } from './look';

// The solid parts of an open floor, in the plan's own metres: x and z are the plan's x and y, and the floor is at y = 0.

/** A box standing on the floor (or a cylinder), its middle at (x, y) on the plan. */
interface Block {
  x: number;
  y: number;
  turn: number;
  length: number;
  depth: number;
  height: number;
  color: THREE.Color;
  round?: boolean;
}

/** Many boxes that are drawn as one: a matrix and a colour each. */
export interface Boxes {
  count: number;
  matrices: Float32Array;
  colors: Float32Array;
}

/** An area's furniture: which boxes and cylinders are its own, to light them up. */
export interface Range {
  boxes: [from: number, to: number];
  drums: [from: number, to: number];
}

export interface FloorShapes {
  /** The board the floor stands on. Its top has the texture coordinates of the plan's bounds. */
  board: THREE.BufferGeometry;
  walls: Boxes;
  /** What fills a part of the floor: walled-off space, counters. */
  masses: THREE.BufferGeometry | null;
  boxes: Boxes;
  drums: Boxes;
  furniture: Map<string, Range>;
}

export interface Bounds {
  x: number;
  y: number;
  width: number;
  depth: number;
}

export function boundsOf(ring: readonly XY[]): Bounds {
  const [xs, ys] = [ring.map(p => p[0]), ring.map(p => p[1])];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, width: Math.max(...xs) - x, depth: Math.max(...ys) - y };
}

/** A geometry's texture coordinates by where it is on the plan, `bounds` being the whole picture. */
export function mapOnto(geometry: THREE.BufferGeometry, { x, y, width, depth }: Bounds): THREE.BufferGeometry {
  const at = geometry.getAttribute('position');
  const uv = new Float32Array(at.count * 2);
  for (let i = 0; i < at.count; i++) {
    uv[2 * i] = (at.getX(i) - x) / width;
    uv[2 * i + 1] = (at.getZ(i) - y) / depth;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

function pack(blocks: readonly Block[]): Boxes {
  const matrices = new Float32Array(blocks.length * 16);
  const colors = new Float32Array(blocks.length * 3);
  blocks.forEach(({ x, y, turn, length, depth, height, color }, i) => {
    const a = (turn * Math.PI) / 180;
    const [cos, sin] = [Math.cos(a), Math.sin(a)];
    matrices.set([cos * length, 0, sin * length, 0, 0, height, 0, 0, -sin * depth, 0, cos * depth, 0, x, 0, y, 1], i * 16);
    color.toArray(colors, i * 3);
  });
  return { count: blocks.length, matrices, colors };
}

const wallBlock = ([x1, y1, x2, y2, thick = 0.25]: Wall, height: number, color: THREE.Color): Block => ({
  x: (x1 + x2) / 2,
  y: (y1 + y2) / 2,
  turn: (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI,
  length: Math.hypot(x2 - x1, y2 - y1) + thick, // so that corners close
  depth: thick,
  height,
  color,
});

const sides = (ring: readonly XY[], thick: number): Wall[] => ring.map(([x, y], i) => [x, y, ...ring[(i + 1) % ring.length], thick]);

/** Between one row of shelves and the next, how deep a row is, and what stays free at its ends (m). */
const AISLE = 1.55;
const SHELF_DEPTH = 0.5;
const SHELF_END = 0.5;

/** Rows of shelves along `turn`, as far as they go inside the ring. */
function shelves({ ring, turn = 0 }: PlanBlock): Block[] {
  const a = (turn * Math.PI) / 180;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  const flat = ring.map(([x, y]): XY => [x * cos + y * sin, y * cos - x * sin]);
  const ys = flat.map(p => p[1]);
  const [low, high] = [Math.min(...ys), Math.max(...ys)];
  const rows = Math.max(1, Math.floor((high - low) / AISLE));
  const out: Block[] = [];
  for (let r = 0; r < rows; r++) {
    const y = (low + high) / 2 + (r - (rows - 1) / 2) * AISLE;
    const cuts = flat
      .flatMap(([x1, y1], i) => {
        const [x2, y2] = flat[(i + 1) % flat.length];
        return y1 > y !== y2 > y ? [x1 + ((y - y1) / (y2 - y1)) * (x2 - x1)] : [];
      })
      .sort((p, q) => p - q);
    for (let c = 0; c + 1 < cuts.length; c += 2) {
      const length = cuts[c + 1] - cuts[c] - 2 * SHELF_END;
      if (length < 1) continue;
      const x = (cuts[c] + cuts[c + 1]) / 2;
      out.push({ x: x * cos - y * sin, y: x * sin + y * cos, turn, length, depth: SHELF_DEPTH, height: HEIGHT.shelf, color: colorOf(PAINT.shelf) });
    }
  }
  return out;
}

const MASS: Partial<Record<PlanBlock['kind'], [height: number, paint: string]>> = {
  solid: [HEIGHT.solid, PAINT.solid],
  desk: [HEIGHT.counter, PAINT.counter],
  cafe: [HEIGHT.counter, PAINT.counter],
};

/** One colour for every corner of a geometry. */
function tinted(geometry: THREE.BufferGeometry, color: THREE.Color): THREE.BufferGeometry {
  const { count } = geometry.getAttribute('position');
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

const OUTER_WALL = 0.4;
const RAIL = 0.12;

/** Everything solid on a floor but its bookable rooms, which each have a colour of their own. */
export function floorShapes(plan: FloorPlan): FloorShapes {
  const voids = plan.blocks.filter(b => b.kind === 'void');
  const board = extrudeFootprint(plan.outline, voids.map(b => b.ring), HEIGHT.board);
  mapOnto(board.translate(0, -HEIGHT.board, 0), boundsOf(plan.outline));

  const wall = colorOf(PAINT.wall);
  const walls = pack([
    ...sides(plan.outline, OUTER_WALL).map(w => wallBlock(w, HEIGHT.wall, wall)),
    ...plan.walls.map(w => wallBlock(w, HEIGHT.wall, wall)),
    ...voids.flatMap(b => sides(b.ring, RAIL)).map(w => wallBlock(w, HEIGHT.rail, colorOf(PAINT.rail))),
  ]);

  const parts = plan.blocks.flatMap(b => {
    const mass = MASS[b.kind];
    return mass ? [tinted(extrudeFootprint(b.ring, undefined, mass[0]), colorOf(mass[1]))] : [];
  });
  const masses = parts.length ? mergeGeometries(parts, false) : null;
  for (const p of parts) p.dispose();

  const [boxes, drums]: [Block[], Block[]] = [plan.blocks.filter(b => b.kind === 'shelves').flatMap(shelves), []];
  const furniture = new Map<string, Range>();
  for (const area of plan.areas) {
    const [b, d] = [boxes.length, drums.length];
    for (const box of area.pieces.flatMap(boxesOf)) (box.round ? drums : boxes).push({ ...box, color: colorOf(PAINT[box.part]) });
    furniture.set(area.id, { boxes: [b, boxes.length], drums: [d, drums.length] });
  }
  return { board, walls, masses, boxes: pack(boxes), drums: pack(drums), furniture };
}

/** A box one metre each way (or a cylinder) that stands on the floor, for `Boxes` to scale. */
export function unitBox(): THREE.BufferGeometry {
  return new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
}

export function unitDrum(): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(0.5, 0.5, 1, 20).translate(0, 0.5, 0);
}
