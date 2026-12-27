// How the camera looks at a floor. Pure.
import type { XZ } from '@/lib/map/types';

type XYZ = [number, number, number];

/** The part of the map nothing lies over, as fractions of its width and height from the top left. */
export interface FreeArea {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Where the camera is, and the point on the floor in the middle of the screen. */
export interface FloorView {
  position: XYZ;
  target: XYZ;
}

/** What has to fit on the screen: an outline on the map, how high it lies, and how high its walls stand on it (m). */
export interface FloorBox {
  outline: readonly XZ[];
  y: number;
  tall: number;
}

/** A camera's vertical field of view (degrees) and its width over its height. */
export interface Lens {
  fov: number;
  aspect: number;
}

/** How steeply the camera looks down at a floor (radians below level): near enough from above to read it as a plan. */
export const FLOOR_PITCH = (62 * Math.PI) / 180;

const dot = (a: XYZ, b: XYZ): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * The view of a floor as large as it fits in the `free` part of the screen, for a camera that looks along `yaw` (radians
 * clockwise from north) and down at `pitch`.
 */
export function fitView({ outline, y, tall }: FloorBox, yaw: number, pitch: number, lens: Lens, free: FreeArea): FloorView {
  const [sin, cos, down, level] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
  const forward: XYZ = [sin * level, -down, -cos * level];
  const right: XYZ = [cos, 0, sin];
  const up: XYZ = [sin * down, level, -cos * down];
  const high = Math.tan((lens.fov * Math.PI) / 360);
  const wide = high * lens.aspect;
  const corners = outline.flatMap(([px, pz]): XYZ[] => [[px, y, pz], [px, y + tall, pz]]);
  /** The camera's place along one axis of the screen whose edges have these slopes, as a line through the farthest points. */
  const along = (axis: XYZ, from: number, to: number) => {
    let [a, b] = [Infinity, -Infinity];
    for (const p of corners) {
      a = Math.min(a, dot(p, axis) - from * dot(p, forward));
      b = Math.max(b, dot(p, axis) - to * dot(p, forward));
    }
    return { depth: (a - b) / (to - from), at: (d: number) => (a + from * d + b + to * d) / 2 };
  };
  const across = along(right, (2 * free.left - 1) * wide, (2 * free.right - 1) * wide);
  const upward = along(up, (1 - 2 * free.bottom) * high, (1 - 2 * free.top) * high);
  const depth = Math.min(across.depth, upward.depth);
  const [r, u] = [across.at(depth), upward.at(depth)];
  const position: XYZ = [0, 1, 2].map(i => right[i] * r + up[i] * u + forward[i] * depth) as XYZ;
  const far = (y - position[1]) / forward[1];
  return { position, target: [position[0] + forward[0] * far, y, position[2] + forward[2] * far] };
}

const QUARTER = Math.PI / 2;
/** Turning the map by a quarter has to bring the floor this much closer to be worth it, and by a half four times as much. */
const TURN_COST = 0.2;

/** The angle between two directions, -π to π. */
export const angleTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/**
 * The view of a floor whose walls run at `turn` degrees: square to them, the way that turns the map least from `yaw`, unless
 * another makes it clearly larger.
 */
export function floorView(floor: FloorBox, turn: number, yaw: number, lens: Lens, free: FreeArea): FloorView {
  let best: { view: FloorView; cost: number } | null = null;
  for (let i = 0; i < 4; i++) {
    const facing = (turn * Math.PI) / 180 + i * QUARTER;
    const view = fitView(floor, facing, FLOOR_PITCH, lens, free);
    const distance = Math.hypot(...view.position.map((v, k) => v - view.target[k]));
    const cost = distance * (1 + TURN_COST * (angleTo(yaw, facing) / QUARTER) ** 2);
    if (!best || cost < best.cost) best = { view, cost };
  }
  return best!.view;
}
