import { act, type RootState } from '@react-three/fiber';
import * as THREE from 'three';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { createFloorFocus } from '@/components/floor/focus';
import FloorLayer from '@/components/map/floor/FloorLayer';
import { FLOOR_Y } from '@/components/map/floor/look';
import type { FloorScene } from '@/components/map/floor/scene';
import { floorNow, type FloorRoom } from '@/lib/floors/now';
import type { FloorPlan, XY } from '@/lib/floors/types';
import { motion, openStage, setTheStage } from './stage';

vi.mock('@react-three/fiber', () => vi.importActual('../../../node_modules/@react-three/fiber/dist/react-three-fiber.esm.js'));

const box = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** 40 by 30 m: tables in the middle of the west half, a study room in the south-east corner, a shelf along the north wall. */
const plan = (floor: string): FloorPlan => ({
  floor, basis: 'plan', outline: box(0, 0, 40, 30), walls: [[20, 0, 20, 10]], sources: [],
  blocks: [{ kind: 'solid', ring: box(30, 0, 40, 10) }, { kind: 'shelves', ring: box(0, 0, 18, 4) }],
  areas: [{ id: 'tables', name: 'Tables', seating: 'tables', pieces: [['table', 10, 15, 0, 1.8, 1, 4], ['round', 10, 18, 0, 1.2, 1.2, 4]] }],
  rooms: [{ eid: 7, ring: box(34, 24, 40, 30) }],
});
const ROOM: FloorRoom = { eid: 7, name: 'Study Room 240', short: '240', seats: 4, state: 'free', time: null };
const FRAME = { x: -20, z: -15, turn: 0 };
const sceneOf = (floor: string, taken = 0.5): FloorScene => ({
  key: `weldon/${floor}`, buildingId: 'weldon', frame: FRAME, now: floorNow(plan(floor), new Map([['tables', taken]]), new Map(), [ROOM]), free: () => ({ left: 0, top: 0, right: 1000, bottom: 800 }),
});
/** Where a place on the plan is on the campus. */
const at = (x: number, y: number): [number, number, number] => [x + FRAME.x, FLOOR_Y, y + FRAME.z];

const focus = createFloorFocus();
const onLeave = vi.fn();
let dragged = false;
const HOME = 9;
const base = { focus, board: new Map(), heightOf: () => HOME, tap: () => (dragged ? null : 'mouse'), onLeave };
const mount = (scene: FloorScene | null = null, ready = scene !== null) => openStage(FloorLayer, { ...base, scene, ready });

setTheStage();
beforeAll(() => {
  // The floor is painted on a canvas, whose context takes everything and draws nothing.
  const context: object = new Proxy({ canvas: { width: 0, height: 0 } }, { get: (own, name) => Reflect.get(own, name) ?? (() => {}) });
  vi.stubGlobal('document', { body: { style: {} }, createElement: () => ({ getContext: () => context }) });
});
afterEach(() => {
  onLeave.mockClear();
  dragged = false;
  focus.point(null);
  focus.pick(null);
});

const trays = (state: RootState) => state.scene.children.filter((c): c is THREE.Group => c instanceof THREE.Group);
const veil = (state: RootState) => state.scene.children.find((c): c is THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> => c instanceof THREE.Mesh)!;
const heat = (tray: THREE.Group) => {
  const found: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  tray.traverse(o => {
    if (o instanceof THREE.Mesh && o.material instanceof THREE.ShaderMaterial) found.push(o as never);
  });
  return found[0];
};
/** The colour in the middle of the tables, as the picture of the heat has it: its chance, 0-255. */
const chanceAtTables = (tray: THREE.Group) => {
  const { image } = heat(tray).material.uniforms.points.value as THREE.DataTexture;
  const i = (Math.floor(16.5 * 3) * image.width + 10 * 3) * 4;
  return image.data![i];
};

describe('an open floor', () => {
  test('comes out of its building to lie over the campus, which goes dark, and stands still once it is there', async () => {
    const { state, show, frames } = await mount();
    expect([trays(state()).length, veil(state()).visible]).toEqual([0, false]);
    await show({ scene: sceneOf('Main'), ready: true });
    const [tray] = trays(state());
    expect(tray.position.y).toBe(HOME);
    frames(6);
    expect(tray.position.y).toBeGreaterThan(HOME);
    expect(tray.position.y).toBeLessThan(FLOOR_Y);
    expect(heat(tray).visible).toBe(false); // its walls first, then its heat
    frames(120);
    expect(tray.position.toArray()).toEqual([FRAME.x, FLOOR_Y, FRAME.z]);
    expect(heat(tray).visible).toBe(true);
    expect(veil(state()).visible).toBe(true);
    expect(veil(state()).material.opacity).toBeCloseTo(0.93);
    const wanted = vi.spyOn(state(), 'invalidate');
    frames(30);
    expect(wanted).not.toHaveBeenCalled();
  });

  test('goes back into it when it closes, and what it was made of is freed', async () => {
    const { state, show, frames } = await mount(sceneOf('Main'));
    frames(120);
    const [tray] = trays(state());
    const parts = new Set<{ addEventListener(type: 'dispose', heard: () => void): void }>();
    tray.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      parts.add(o.geometry);
      for (const m of [o.material].flat()) parts.add(m);
    });
    const freed = vi.fn();
    for (const p of parts) p.addEventListener('dispose', freed);
    await show({ scene: null });
    frames(4);
    expect(trays(state())).toEqual([tray]);
    expect(tray.position.y).toBeLessThan(FLOOR_Y);
    await act(async () => void frames(120));
    expect(trays(state())).toEqual([]);
    frames(1);
    expect(veil(state()).visible).toBe(false);
    expect(freed).toHaveBeenCalledTimes(parts.size);
  });

  test('makes way for another, which may be the one that was just left', async () => {
    const { state, show, frames } = await mount(sceneOf('Main'));
    frames(120);
    await show({ scene: sceneOf('2nd') });
    frames(3);
    expect(trays(state())).toHaveLength(2);
    await show({ scene: sceneOf('Main') }); // back again at once
    expect(trays(state())).toHaveLength(2);
    await act(async () => void frames(120));
    expect(trays(state()).map(t => t.position.y)).toEqual([FLOOR_Y]);
  });

  test('with less motion it is simply there, and simply gone', async () => {
    motion.less = true;
    const { state, show, frames } = await mount(sceneOf('Main'));
    frames(1);
    expect(trays(state()).map(t => t.position.y)).toEqual([FLOOR_Y]);
    expect(heat(trays(state())[0]).visible).toBe(true);
    await show({ scene: null });
    await act(async () => void frames(1));
    expect(trays(state())).toEqual([]);
  });

  test('takes the colours of another time without being built again', async () => {
    const first = sceneOf('Main', 0.95);
    const { state, show, frames } = await mount(first);
    frames(120);
    const [tray] = trays(state());
    const busy = chanceAtTables(tray);
    const later = floorNow(first.now.plan, new Map([['tables', 0.2]]), new Map(), [ROOM]);
    await show({ scene: { ...first, now: later } });
    expect(trays(state())).toEqual([tray]);
    expect(chanceAtTables(tray)).toBeGreaterThan(busy + 50);
    const { turned } = heat(tray).material.uniforms;
    expect(turned.value).toBe(0); // still the old ones
    frames(60);
    expect(turned.value).toBe(1);
  });
});

describe('the pointer on an open floor', () => {
  const open = async () => {
    const stage = await mount(sceneOf('Main'));
    stage.frames(120);
    return stage;
  };

  test('lights up the part of the floor, or the study room, that it is on', async () => {
    const { point } = await open();
    point('pointermove', ...at(10, 15));
    expect(focus.pointed()).toBe('area/tables');
    point('pointermove', ...at(37, 27));
    expect(focus.pointed()).toBe('room/7');
    point('pointermove', ...at(26, 20)); // bare floor
    expect(focus.pointed()).toBeNull();
  });

  test('picks it with a click, and lets go of it with a second one or a click on bare floor', async () => {
    const { click } = await open();
    click(...at(10, 15));
    expect(focus.picked()).toBe('area/tables');
    click(...at(37, 27));
    expect(focus.picked()).toBe('room/7');
    click(...at(37, 27));
    expect(focus.picked()).toBeNull();
    click(...at(10, 15));
    click(...at(26, 20));
    expect(focus.picked()).toBeNull();
    expect(onLeave).not.toHaveBeenCalled();
  });

  test('closes the floor with a click beside it, unless something is still picked or it was a drag', async () => {
    const { click } = await open();
    click(...at(10, 15));
    click(...at(-15, 15));
    expect([focus.picked(), onLeave.mock.calls.length]).toEqual([null, 0]);
    dragged = true;
    click(...at(-15, 15));
    expect(onLeave).not.toHaveBeenCalled();
    dragged = false;
    click(...at(-15, 15));
    expect(onLeave).toHaveBeenCalledOnce();
  });

  test('is left to the map while no floor is open', async () => {
    const { point, click } = await mount();
    point('pointermove', ...at(10, 15));
    click(...at(10, 15));
    expect([focus.pointed(), focus.picked(), onLeave.mock.calls.length]).toEqual([null, null, 0]);
  });
});

test('its shaders are compiled once, as soon as a building is open whose floors can be', async () => {
  const { compile, show } = await mount();
  expect(compile).not.toHaveBeenCalled();
  await show({ ready: true });
  const count = compile.mock.calls.length;
  expect(count).toBeGreaterThan(0);
  await show({ ready: false });
  await show({ ready: true });
  await show({ scene: sceneOf('Main') });
  expect(compile).toHaveBeenCalledTimes(count);
});

test('the sample that is compiled has every kind of surface a floor has', async () => {
  const { compile, state, show, frames } = await mount(null, true);
  /** What makes three.js write a shader of its own. */
  const kinds = (root: THREE.Object3D) => {
    const out = new Set<string>();
    root.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      for (const m of [o.material].flat()) out.add([m.type, o instanceof THREE.InstancedMesh && 'many', o instanceof THREE.InstancedMesh && o.instanceColor && 'each its colour', m.vertexColors && 'tinted', m.map && 'painted', m.fog && 'fog'].filter(Boolean).join(', '));
    });
    return out;
  };
  const compiled = new Set(compile.mock.calls.flatMap(([part]) => [...kinds(part as THREE.Object3D)]));
  await show({ scene: sceneOf('Main') });
  frames(5);
  const drawn = new Set([...kinds(trays(state())[0]), ...kinds(veil(state()))]);
  expect(drawn.size).toBeGreaterThan(4);
  expect([...drawn].filter(k => !compiled.has(k))).toEqual([]);
});
