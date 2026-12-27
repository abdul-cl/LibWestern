import { createRoot } from '@react-three/fiber';
import { act, createElement, createRef, Fragment } from 'react';
import { PerspectiveCamera, Vector3, type WebGLRenderer } from 'three';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { CampusHandle, FloorShot } from '@/components/map/CameraRig';
import type { MapControlsImpl } from '@/components/map/MapControls';
import type { Place } from '@/components/map/useStudyBuildings';
import type { FreeArea } from '@/lib/floors/view';
import { cameraStart } from '@/lib/map/geometry';
import type { XZ } from '@/lib/map/types';

// The real camera rig and controls in R3F's real render loop, on fake time. Only the renderer and the DOM are stand-ins.

const FRAME_MS = 10;
/** How long the first draw holds everything up, compiling shaders and drawing the shadows. */
const FIRST_DRAW_MS = 400;
const bounds = { minX: -900, maxX: 900, minZ: -900, maxZ: 900 };
const start = cameraStart(bounds);
/** The opening view on a phone held upright, where the sheet covers the lower half: everything sits higher up. */
const UPRIGHT_Y = 0.225;
const upright = cameraStart(bounds, UPRIGHT_Y);
/** Metres from the camera to its target: in the opening view, and while it waits for the opening. */
const HOME = 900;
const BACK = 954;
const places = new Map<string, Place>([['weldon', { id: 'weldon', x: 200, z: -100, height: 20, floors: 1, ring: [] }]]);

let html: { dataset: DOMStringMap };
let page: EventTarget;
/** Leaves the map page. R3F's loop is shared by every scene, so it has to come to rest before the clock goes away. */
let close = () => {};
const phase = () => html.dataset.opening;

/** Lets `ms` go by, frame by frame. */
const run = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

/** The map page appears, Weldon `screenY` down it, and its campus mounts; nothing is drawn until time moves. */
async function openMap(screenY = 0.5) {
  const { opening } = await import('@/lib/opening');
  const { default: CameraRig, CameraControls, useOpeningView } = await import('@/components/map/CameraRig');
  opening.begin();

  /** The mouse lies on the map; `felt` counts the times the scene looked again at what is under it. */
  const mouse = { over: true, felt: 0 };
  const stage = Object.assign(new EventTarget(), {
    matches: () => mouse.over,
    style: {},
    ownerDocument: new EventTarget(),
    clientWidth: 1280,
    clientHeight: 800,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800 }),
    setPointerCapture() {},
    releasePointerCapture() {},
  }) as unknown as HTMLElement;
  const camera = new PerspectiveCamera(40, 1.6, 3, 9000);
  camera.position.set(...cameraStart(bounds, screenY).position);
  camera.lookAt(...cameraStart(bounds, screenY).target);
  /** The options for the Canvas's camera at each render. A new object would have R3F make a new camera. */
  const cameras = new Set<object>();
  /** What each drawn frame showed. */
  const frames: { distance: number; phase: string | undefined }[] = [];
  const clock = performance.now.bind(performance);
  performance.now = () => clock() + (frames.length > 0 ? FIRST_DRAW_MS : 0);
  const gl = {
    domElement: stage,
    shadowMap: {},
    xr: new EventTarget(),
    setPixelRatio() {},
    setSize() {},
    render: () => frames.push({ distance: camera.position.length(), phase: phase() }),
  } as unknown as WebGLRenderer;
  const handle = createRef<CampusHandle>();
  const root = createRoot({} as HTMLCanvasElement);
  const Scene = ({ screenY, floor }: { screenY: number; floor: FloorShot | null }) => {
    const view = useOpeningView(bounds, screenY);
    cameras.add(view.camera);
    return createElement(
      Fragment,
      null,
      createElement(CameraRig, { handle, start: view.start, bounds, places, floor }),
      createElement(CameraControls, { target: view.target, bounds, coarse: false, onStart() {}, onEnd() {} }),
    );
  };
  /** Shows the scene, turns the phone (the same scene with Weldon elsewhere on the screen), or opens and closes a floor. */
  let shown = { screenY, floor: null as FloorShot | null };
  const show = (next: Partial<typeof shown> = {}) => root.render(createElement(Scene, (shown = { ...shown, ...next })));
  let store!: ReturnType<typeof show>;
  act(() => {
    void root.configure({
      gl,
      camera,
      dpr: 1,
      frameloop: 'demand',
      size: { width: 1280, height: 800, top: 0, left: 0 },
      events: () => ({ enabled: true, priority: 1, connected: stage, update: () => void mouse.felt++ }),
    });
    store = show();
  });

  const distance = () => camera.position.length();
  /** A mouse press on the map, as the browser delivers it: the window hears it first. */
  const press = () => {
    page.dispatchEvent(new Event('pointerdown'));
    stage.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 640, clientY: 400 }));
  };
  close = () => {
    act(() => root.unmount());
    run(FRAME_MS * 5);
    close = () => {};
  };
  return {
    camera,
    cameras,
    distance,
    frames,
    handle,
    mouse,
    press,
    controls: () => store.getState().controls as unknown as MapControlsImpl,
    turn: (screenY: number) => act(() => void show({ screenY })),
    open: (floor: FloorShot | null) => act(() => void show({ floor })),
    resize: (width: number, height: number) => act(() => store.getState().setSize(width, height)),
  };
}

beforeEach(() => {
  vi.resetModules(); // a fresh page load
  vi.useFakeTimers();
  html = { dataset: {} };
  page = Object.assign(new EventTarget(), { matchMedia: () => ({ matches: false }) });
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('document', { documentElement: html });
  vi.stubGlobal('window', page);
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(performance.now()), FRAME_MS));
  vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
});
afterEach(() => {
  close();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the opening, seen from the camera', () => {
  test('waits farther back until the campus has been drawn once, and only then lets the map in', async () => {
    const { distance, frames } = await openMap();
    expect(distance()).toBeCloseTo(BACK, 6);
    expect(frames).toEqual([]);
    run(FRAME_MS);
    expect(frames).toHaveLength(1);
    expect(frames[0].distance).toBeCloseTo(BACK, 6);
    expect(frames[0].phase).toBe('loading');
    run(FRAME_MS);
    expect(frames).toHaveLength(2);
    expect(frames[1].distance).toBeCloseTo(BACK, 6);
    expect(frames[1].phase).toBe('map');
  });

  test('eases into the opening view in 900 ms, without a jump, and the scene goes back to sleep', async () => {
    const { camera, distance, frames } = await openMap();
    run(2 * FRAME_MS); // drawn; the ease starts now
    run(450);
    expect(distance()).toBeCloseTo(HOME + (BACK - HOME) * 0.5 ** 3, 1);
    run(450);
    expect(phase()).toBe('done');
    camera.position.toArray().forEach((v, i) => expect(v).toBeCloseTo(start.position[i], 6));

    const steps = frames.slice(1).map((f, i) => frames[i].distance - f.distance);
    expect(Math.min(...steps)).toBeGreaterThan(-1e-6); // never moves back out
    expect(Math.max(...steps)).toBeLessThan(2); // under 0.2% closer per frame
    const count = frames.length;
    run(5000);
    expect(frames.length - count).toBeLessThanOrEqual(2);
  });

  test('a press on the map, or a key it never hears, stops it where it is and shows everything', async () => {
    for (const input of ['press', 'key']) {
      vi.resetModules();
      const { distance, press } = await openMap();
      run(2 * FRAME_MS + 200);
      if (input === 'press') press();
      else page.dispatchEvent(new Event('keydown'));
      expect(phase()).toBe('done');
      const held = distance();
      expect(held).toBeGreaterThan(HOME + 10);
      run(2000);
      expect(distance()).toBeCloseTo(held, 6);
      close();
    }
  });

  test('a drag that began before the first frame keeps the camera; the map still fades in', async () => {
    const { distance, press } = await openMap();
    press();
    expect(phase()).toBe('loading');
    run(2 * FRAME_MS);
    expect(phase()).toBe('map');
    run(2000);
    expect(phase()).toBe('done');
    expect(distance()).toBeCloseTo(BACK, 6);
  });

  test('a place chosen while it waits or eases is where the camera goes', async () => {
    for (const before of [0, 2 * FRAME_MS + 200]) {
      vi.resetModules();
      const { camera, handle } = await openMap();
      run(before);
      const distance = camera.position.y;
      act(() => handle.current?.focusBuilding('weldon'));
      run(3000);
      expect(phase()).toBe('done');
      expect(camera.position.y).toBeCloseTo(distance, 6); // a focus keeps its height
      const seen = camera.position.clone().set(200, 24, -100).project(camera);
      expect(seen.x).toBeCloseTo(0, 3);
      expect(seen.y).toBeCloseTo(0, 3);
      close();
    }
  });

  test('Reset view goes to the opening view, not to where the camera waited', async () => {
    const { distance, handle, press } = await openMap();
    run(2 * FRAME_MS);
    press();
    act(() => handle.current?.resetView());
    run(3000);
    expect(distance()).toBeCloseTo(HOME, 6);
  });

  test('on its way home the camera goes round the campus, not over the top of it or through the middle', async () => {
    const { camera, controls, handle } = await openMap();
    run(2000);
    const [x, , z] = start.position;
    camera.position.set(-x, 300, -z);
    act(() => controls().update());
    act(() => handle.current?.goHome());
    let nearest = Infinity;
    for (let ms = 0; ms < 1500; ms += FRAME_MS) {
      run(FRAME_MS);
      nearest = Math.min(nearest, Math.hypot(camera.position.x, camera.position.z));
    }
    expect(nearest).toBeGreaterThan(Math.hypot(x, z) * 0.9);
    camera.position.toArray().forEach((v, i) => expect(v).toBeCloseTo(start.position[i], 1));
  });

  test('where it lands, the map looks again at what is under a mouse that has kept still, if that is on it', async () => {
    const { handle, mouse } = await openMap();
    run(5000);
    mouse.felt = 0;
    act(() => handle.current?.focusBuilding('weldon'));
    run(100);
    expect(mouse.felt).toBe(0);
    run(3000);
    expect(mouse.felt).toBe(1);
    mouse.over = false;
    act(() => handle.current?.resetView());
    run(3000);
    expect(mouse.felt).toBe(1);
  });

  test('a glide sets off gently, however long the map rested before it', async () => {
    const { camera, handle } = await openMap();
    run(5000); // the first frame after a rest reports the whole rest
    const at = [camera.position.clone()];
    act(() => handle.current?.focusBuilding('weldon'));
    for (let ms = 0; ms < 1000; ms += FRAME_MS) {
      run(FRAME_MS);
      at.push(camera.position.clone());
    }
    const goal = at.at(-1)!;
    const way = at[0].distanceTo(goal);
    const steps = at.slice(1).map((p, i) => p.distanceTo(at[i]) / way);
    expect(Math.max(...steps)).toBeLessThan(0.1);
    expect(steps[0]).toBeGreaterThan(0.01); // but it does set off at once
    expect(at[500 / FRAME_MS].distanceTo(goal) / way).toBeLessThan(0.01); // and is as good as there in half a second
  });

  test('coming back to the map finds it in the opening view at once', async () => {
    await openMap();
    run(2000);
    close();
    const { distance, frames } = await openMap();
    expect(distance()).toBeCloseTo(HOME, 6);
    run(2000);
    expect(phase()).toBe('done');
    for (const f of frames) expect(f.distance).toBeCloseTo(HOME, 6);
  });

  test('turning the phone moves nothing by itself; Reset view then goes to the new opening view', async () => {
    const { camera, cameras, handle, turn } = await openMap(UPRIGHT_Y);
    run(2000);
    camera.position.toArray().forEach((v, i) => expect(v).toBeCloseTo(upright.position[i], 6));
    turn(0.5);
    run(2000);
    camera.position.toArray().forEach((v, i) => expect(v).toBeCloseTo(upright.position[i], 6));
    expect(cameras.size).toBe(1);
    act(() => handle.current?.resetView());
    run(3000);
    camera.position.toArray().forEach((v, i) => expect(v).toBeCloseTo(start.position[i], 6));
  });

  test('a phone turned while the map loads opens in the view for how it is held now, looking the same way all along', async () => {
    const { camera, turn } = await openMap(UPRIGHT_Y);
    const ahead = camera.getWorldDirection(new Vector3());
    turn(0.5);
    for (let ms = 0; ms < 1200; ms += FRAME_MS) {
      run(FRAME_MS);
      expect(camera.getWorldDirection(new Vector3()).angleTo(ahead)).toBeLessThan(1e-6);
    }
    expect(phase()).toBe('done');
    camera.position.toArray().forEach((v, i) => expect(v).toBeCloseTo(start.position[i], 6));
  });

  test('with reduced motion Reset view and a chosen place jump there, with no glide', async () => {
    page = Object.assign(page, { matchMedia: (q: string) => ({ matches: q === '(prefers-reduced-motion: reduce)' }) });
    const { camera, handle } = await openMap();
    run(1000);
    act(() => handle.current?.focusBuilding('weldon'));
    run(2 * FRAME_MS);
    const seen = camera.position.clone().set(200, 24, -100).project(camera);
    expect(seen.x).toBeCloseTo(0, 3);
    expect(seen.y).toBeCloseTo(0, 3);
    act(() => handle.current?.resetView());
    run(2 * FRAME_MS);
    camera.position.toArray().forEach((v, i) => expect(v).toBeCloseTo(start.position[i], 6));
  });

  test('with reduced motion the camera never moves', async () => {
    page = Object.assign(page, { matchMedia: (q: string) => ({ matches: q === '(prefers-reduced-motion: reduce)' }) });
    const { frames } = await openMap();
    run(2 * FRAME_MS);
    expect(phase()).toBe('labels');
    run(160);
    expect(phase()).toBe('done');
    run(2000);
    for (const f of frames) expect(f.distance).toBeCloseTo(HOME, 6);
  });
});

describe('an open floor, seen from the camera', () => {
  /** Longer than any flight takes. */
  const THERE = 1600;
  let free: FreeArea;
  beforeEach(() => {
    free = { left: 0.3, top: 0.05, right: 0.95, bottom: 0.9 };
  });

  const block = (w: number, d: number, x = 200, z = -100): XZ[] => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
  const floor = (w: number, d: number, x = 200, z = -100): FloorShot => ({
    outline: block(w, d, x, z),
    whole: block(w, d, x, z),
    y: 75,
    tall: 1.7,
    turn: 0,
    free: () => free,
  });
  /** What part of the screen its outline takes up. */
  const seen = (camera: PerspectiveCamera, outline: readonly XZ[]) => {
    camera.updateMatrixWorld();
    const at = outline.flatMap(([x, z]) => [75, 76.7].map(y => new Vector3(x, y, z).project(camera)));
    const [xs, ys] = [at.map(p => (p.x + 1) / 2), at.map(p => (1 - p.y) / 2)];
    return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
  };
  const fits = (camera: PerspectiveCamera, outline: readonly XZ[]) => {
    const e = seen(camera, outline);
    expect(e.left).toBeGreaterThan(free.left - 0.01);
    expect(e.right).toBeLessThan(free.right + 0.01);
    expect(e.top).toBeGreaterThan(free.top - 0.01);
    expect(e.bottom).toBeLessThan(free.bottom + 0.01);
    // As large as that allows, one way or the other.
    expect(Math.max((e.right - e.left) / (free.right - free.left), (e.bottom - e.top) / (free.bottom - free.top))).toBeGreaterThan(0.97);
  };
  /** The map, with the opening over. */
  const settled = async () => {
    const map = await openMap();
    run(2000);
    const pose = () => [...map.camera.position.toArray(), ...map.controls().target.toArray()];
    const isAt = (at: number[]) => pose().forEach((v, i) => expect(v).toBeCloseTo(at[i], 1));
    return { ...map, pose, isAt };
  };

  test('flies to all of it, smoothly, and rests there', async () => {
    const { camera, frames, open } = await settled();
    const shot = floor(60, 40);
    const at = [camera.position.clone()];
    open(shot);
    for (let ms = 0; ms < THERE; ms += FRAME_MS) {
      run(FRAME_MS);
      at.push(camera.position.clone());
    }
    fits(camera, shot.outline);
    const way = at.slice(1).reduce((sum, p, i) => sum + p.distanceTo(at[i]), 0);
    expect(Math.max(...at.slice(1).map((p, i) => p.distanceTo(at[i]) / way))).toBeLessThan(0.1);
    const count = frames.length;
    run(3000);
    expect(frames.length - count).toBeLessThanOrEqual(2);
  });

  test('goes back to where the map was when it closes, by way of any other floors', async () => {
    const { camera, handle, open, pose, isAt } = await settled();
    act(() => handle.current?.focusBuilding('weldon'));
    run(THERE);
    const before = pose();
    open(floor(60, 40));
    run(THERE);
    const next = floor(20, 30, 210, -90);
    open(next);
    run(THERE);
    fits(camera, next.outline);
    open(null);
    run(THERE);
    isAt(before);
  });

  test('a building chosen on the way back from a floor is seen from where the map was, as at any other time', async () => {
    const { handle, open, pose, isAt } = await settled();
    act(() => handle.current?.focusBuilding('weldon'));
    run(THERE);
    const there = pose();
    act(() => handle.current?.resetView());
    run(THERE);
    for (const after of [0, 100, 300, 500]) {
      open(floor(60, 40));
      run(THERE);
      open(null);
      run(after);
      act(() => handle.current?.focusBuilding('weldon'));
      run(THERE);
      isAt(there);
      act(() => handle.current?.resetView());
      run(THERE);
    }
  });

  test('opened during the opening, it still goes back to the opening view', async () => {
    for (const before of [0, 2 * FRAME_MS + 200]) {
      vi.resetModules();
      const map = await openMap();
      run(before);
      map.open(floor(60, 40));
      run(THERE);
      fits(map.camera, floor(60, 40).outline);
      map.open(null);
      run(THERE);
      map.camera.position.toArray().forEach((v, i) => expect(v).toBeCloseTo(start.position[i], 1));
      close();
    }
  });

  test('closed half way there, it turns round', async () => {
    const { open, pose, isAt } = await settled();
    const before = pose();
    open(floor(60, 40));
    run(200);
    open(null);
    run(THERE);
    isAt(before);
  });

  test('a drag has to wait for the flight to end; then the floor is the reader\'s to move, but not to lose', async () => {
    const { camera, controls, open, press } = await settled();
    const shot = floor(60, 40);
    open(shot);
    run(100);
    press();
    run(THERE);
    fits(camera, shot.outline);
    expect(controls().enabled).toBe(true);
    const whole = camera.position.distanceTo(controls().target);
    expect(controls().minDistance).toBeLessThan(whole / 2);
    expect(controls().maxDistance).toBeGreaterThan(whole);
    expect(controls().maxDistance).toBeLessThan(whole * 2);
    controls().target.x += 500;
    camera.position.x += 500;
    act(() => controls().update());
    run(5 * FRAME_MS);
    expect(controls().target.x).toBeLessThan(200 + 30 + 10);
  });

  test('opens on the part of it that has seats, and all of it is a zoom and a drag away', async () => {
    const { camera, controls, open } = await settled();
    const shot = { ...floor(30, 20, 180), whole: block(120, 80) };
    open(shot);
    run(THERE);
    fits(camera, shot.outline);
    const near = camera.position.distanceTo(controls().target);
    expect(controls().maxDistance).toBeGreaterThan(near * 3);
    controls().target.x += 500;
    camera.position.x += 500;
    act(() => controls().update());
    run(5 * FRAME_MS);
    expect(controls().target.x).toBeGreaterThan(200 + 50);
    expect(controls().target.x).toBeLessThan(200 + 60 + 10);
  });

  test('is fitted again when the free part of the map changes, unless the reader has moved it; Reset view always does', async () => {
    const { camera, handle, open, press, pose } = await settled();
    const shot = floor(60, 40);
    open(shot);
    run(THERE);
    free = { left: 0.02, top: 0.05, right: 0.98, bottom: 0.45 };
    act(() => handle.current?.refitFloor());
    run(THERE);
    fits(camera, shot.outline);

    press();
    const held = pose();
    free = { left: 0.3, top: 0.05, right: 0.95, bottom: 0.9 };
    act(() => handle.current?.refitFloor());
    run(THERE);
    pose().forEach((v, i) => expect(v).toBeCloseTo(held[i], 6));
    act(() => handle.current?.resetView());
    run(THERE);
    fits(camera, shot.outline);
  });

  test('is fitted again in a window of another size', async () => {
    const { camera, open, resize } = await settled();
    const shot = floor(60, 40);
    open(shot);
    run(THERE);
    resize(700, 900);
    run(THERE);
    expect(camera.aspect).toBeCloseTo(700 / 900);
    fits(camera, shot.outline);
  });

  test('sent home, the camera goes to the opening view when the floor closes, also from half way back', async () => {
    const { handle, open, press, isAt } = await settled();
    const home = [...start.position, ...start.target];
    act(() => handle.current?.focusBuilding('weldon'));
    run(THERE);
    open(floor(60, 40));
    run(THERE);
    press();
    act(() => handle.current?.goHome());
    open(null);
    run(THERE);
    isAt(home);

    act(() => handle.current?.focusBuilding('weldon'));
    run(THERE);
    open(floor(60, 40));
    run(THERE);
    open(null);
    run(150);
    act(() => handle.current?.goHome());
    run(THERE);
    isAt(home);
  });

  test('a building chosen meanwhile is where the map is when the floor closes', async () => {
    const { camera, handle, open } = await settled();
    open(floor(60, 40, -300, 250));
    run(THERE);
    act(() => handle.current?.focusBuilding('weldon'));
    open(null);
    run(THERE);
    const at = new Vector3(200, 24, -100).project(camera);
    expect(at.x).toBeCloseTo(0, 2);
    expect(at.y).toBeCloseTo(0, 2);
  });

  test('with reduced motion it cuts to the floor and back', async () => {
    page = Object.assign(page, { matchMedia: (q: string) => ({ matches: q === '(prefers-reduced-motion: reduce)' }) });
    const { camera, open, pose, isAt } = await settled();
    const before = pose();
    const shot = floor(60, 40);
    open(shot);
    run(3 * FRAME_MS);
    fits(camera, shot.outline);
    open(null);
    run(3 * FRAME_MS);
    isAt(before);
  });
});
