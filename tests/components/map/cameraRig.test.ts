import { createRoot } from '@react-three/fiber';
import { act, createElement, createRef, Fragment } from 'react';
import { PerspectiveCamera, Vector3, type WebGLRenderer } from 'three';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { CampusHandle } from '@/components/map/CameraRig';
import type { Place } from '@/components/map/useStudyBuildings';
import { cameraStart } from '@/lib/map/geometry';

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
const places = new Map<string, Place>([['weldon', { id: 'weldon', x: 200, z: -100, height: 20, floors: 1 }]]);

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

  const stage = Object.assign(new EventTarget(), {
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
  const Scene = ({ screenY }: { screenY: number }) => {
    const view = useOpeningView(bounds, screenY);
    cameras.add(view.camera);
    return createElement(
      Fragment,
      null,
      createElement(CameraRig, { handle, start: view.start, bounds, places }),
      createElement(CameraControls, { target: view.target, bounds, coarse: false, onStart() {}, onEnd() {} }),
    );
  };
  /** Shows the scene, or turns the phone: the same scene with Weldon elsewhere on the screen. */
  const show = (screenY: number) => root.render(createElement(Scene, { screenY }));
  act(() => {
    void root.configure({
      gl,
      camera,
      dpr: 1,
      frameloop: 'demand',
      size: { width: 1280, height: 800, top: 0, left: 0 },
      events: () => ({ enabled: true, priority: 1, connected: stage }),
    });
    show(screenY);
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
  return { camera, cameras, distance, frames, handle, press, turn: (y: number) => act(() => void show(y)) };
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
