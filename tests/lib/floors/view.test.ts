import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { angleTo, fitView, type FloorBox, FLOOR_PITCH, floorView, type FloorView, type FreeArea } from '@/lib/floors/view';
import type { XZ } from '@/lib/map/types';

const lens = { fov: 40, aspect: 1.6 };
const all: FreeArea = { left: 0, top: 0, right: 1, bottom: 1 };
/** A floor `w` by `d` metres, 75 m up, with nothing standing on it unless it says so. */
const block = (w: number, d: number, { x = 0, z = 0, tall = 0 } = {}): FloorBox => ({
  outline: [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]],
  y: 75,
  tall,
});

/** Where a real camera at a view puts each point: fractions of the screen from the top left. */
function onScreen(view: FloorView, points: readonly XZ[], y: number, { fov, aspect } = lens): [number, number][] {
  const camera = new PerspectiveCamera(fov, aspect, 1, 5000);
  camera.position.set(...view.position);
  camera.lookAt(...view.target);
  camera.updateMatrixWorld();
  return points.map(([x, z]) => {
    const p = new Vector3(x, y, z).project(camera);
    return [(p.x + 1) / 2, (1 - p.y) / 2];
  });
}

const edges = (at: [number, number][]) => ({
  left: Math.min(...at.map(p => p[0])), right: Math.max(...at.map(p => p[0])), top: Math.min(...at.map(p => p[1])), bottom: Math.max(...at.map(p => p[1])),
});

describe('fitting a floor on the screen', () => {
  it('touches the free part of the screen on both sides of its longer way, and stays inside it on the other', () => {
    const free = { left: 0.3, top: 0.05, right: 0.95, bottom: 0.9 };
    for (const [w, d] of [[120, 40], [40, 120]]) {
      const floor = block(w, d, { x: 70, z: -300 });
      const e = edges(onScreen(fitView(floor, 0.6, FLOOR_PITCH, lens, free), floor.outline, 75));
      const [tightX, tightY] = [Math.abs(e.right - e.left - 0.65) < 1e-6, Math.abs(e.bottom - e.top - 0.85) < 1e-6];
      expect(tightX || tightY).toBe(true);
      expect(e.left).toBeGreaterThanOrEqual(0.3 - 1e-6);
      expect(e.right).toBeLessThanOrEqual(0.95 + 1e-6);
      expect(e.top).toBeGreaterThanOrEqual(0.05 - 1e-6);
      expect(e.bottom).toBeLessThanOrEqual(0.9 + 1e-6);
    }
  });

  it('leaves room at the top for the walls that stand on it, which is a lot on a small floor', () => {
    const room = block(8, 14, { tall: 1.7 });
    const free = { left: 0.3, top: 0.05, right: 0.95, bottom: 0.9 };
    const view = fitView(room, 0.6, FLOOR_PITCH, lens, free);
    const tops = edges(onScreen(view, room.outline, 76.7));
    expect(tops.top).toBeCloseTo(0.05);
    expect(edges(onScreen(view, room.outline, 75)).bottom).toBeCloseTo(0.9);
    expect(tops.left).toBeGreaterThan(0.3);
    expect(tops.right).toBeLessThan(0.95);
  });

  it('looks at a point on the floor itself', () => {
    const { target } = fitView(block(50, 50), 1, FLOOR_PITCH, lens, all);
    expect(target[1]).toBe(75);
  });

  it('has what lies ahead of the way it faces at the top', () => {
    const north: XZ = [0, -20];
    const [[, y], [, y2]] = onScreen(fitView(block(50, 50), 0, FLOOR_PITCH, lens, all), [north, [0, 20]], 75);
    expect(y).toBeLessThan(y2);
  });
});

describe('which way round a floor is shown', () => {
  /** The compass way the camera faces, in degrees. */
  const facing = ({ position: [x, , z], target: [u, , w] }: FloorView) => Math.round((Math.atan2(u - x, z - w) * 180) / Math.PI);
  const deg = (d: number) => (d * Math.PI) / 180;

  it('is square to its walls, the way that turns the map least', () => {
    expect(facing(floorView(block(60, 60), -35, deg(-45), lens, all))).toBe(-35);
    expect(facing(floorView(block(60, 60), -35, deg(40), lens, all))).toBe(55);
    expect(Math.abs(facing(floorView(block(60, 60), 10, deg(-160), lens, all)))).toBe(170);
  });

  it('turns a long floor along the screen when that makes it a good deal larger', () => {
    expect(facing(floorView(block(20, 120), 0, deg(-40), lens, all))).toBe(-90);
    expect(facing(floorView(block(20, 120), 0, deg(-40), { fov: 40, aspect: 0.6 }, all))).toBe(0);
  });

  it('does not turn the map round for a floor that is a little larger from the other side', () => {
    // Wide at the south end: from the north, that end is the far one.
    const wedge: FloorBox = { outline: [[-41, -25], [41, -25], [45, 25], [-45, 25]], y: 75, tall: 0 };
    const from = (yaw: number) => { const v = fitView(wedge, deg(yaw), FLOOR_PITCH, lens, all); return Math.hypot(...v.position.map((p, i) => p - v.target[i])); };
    expect(from(180)).toBeLessThan(from(0));
    expect(facing(floorView(wedge, 0, deg(-60), lens, all))).toBe(0);
    expect(Math.abs(facing(floorView(wedge, 0, deg(-120), lens, all)))).toBe(180);
  });

  it('measures angles the short way round', () => {
    expect(angleTo(deg(170), deg(-170))).toBeCloseTo(deg(20));
    expect(angleTo(0, deg(-90))).toBeCloseTo(deg(-90));
  });
});
