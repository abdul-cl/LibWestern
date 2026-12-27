// A real R3F scene with a stand-in for the WebGL renderer: what it draws is for the browser to show, but when it moves, what
// it costs at rest, what it frees and what the pointer meets can be tested. A test that uses it has to have this line, too,
// since Node resolves R3F to its CommonJS build, which brings a second copy of three; the ES build shares ours:
// vi.mock('@react-three/fiber', () => vi.importActual('../../../node_modules/@react-three/fiber/dist/react-three-fiber.esm.js'));
import { act, advance, createRoot, extend, type RootState } from '@react-three/fiber';
import { createElement, type FunctionComponent } from 'react';
import * as THREE from 'three';
import { afterEach, beforeAll, beforeEach, vi } from 'vitest';
import { stageEvents } from '@/components/map/sceneEvents';

const SIZE = { width: 1000, height: 800, top: 0, left: 0 };

/** `less`: the visitor asked their system for less motion. */
export const motion = { less: false };
let unmount: () => Promise<void> = async () => {};

/** What `openStage` needs before and after each test. Call it once in a file that uses it. */
export function setTheStage(): void {
  beforeAll(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('window', { matchMedia: () => ({ matches: motion.less }) });
    extend(THREE as never);
  });
  beforeEach(() => {
    motion.less = false;
    // R3F still makes a THREE.Clock, which three warns about.
    const { warn } = console;
    vi.spyOn(console, 'warn').mockImplementation((...args) => {
      if (!String(args[0]).startsWith('THREE.Clock')) warn(...args);
    });
  });
  afterEach(async () => {
    await unmount();
    unmount = async () => {};
    vi.restoreAllMocks();
  });
}

export async function openStage<P extends object>(Scene: FunctionComponent<P>, first: P, camera = { position: [0, 160, 420] as [number, number, number], fov: 40, near: 3, far: 9000 }) {
  let shadowDraws = 0;
  const canvas = Object.assign(new EventTarget(), { style: {} as CSSStyleDeclaration, getBoundingClientRect: () => SIZE });
  const shadowMap = { enabled: false, type: 0, autoUpdate: true, needsUpdate: false };
  const compile = vi.fn();
  const gl = {
    domElement: canvas,
    shadowMap,
    compile,
    render(scene: THREE.Scene) {
      scene.updateMatrixWorld();
      if (shadowMap.autoUpdate || shadowMap.needsUpdate) shadowDraws++;
      shadowMap.needsUpdate = false;
    },
    setPixelRatio() {},
    setSize() {},
    dispose() {},
    forceContextLoss() {},
    renderLists: { dispose() {} },
    xr: new EventTarget(),
  };
  const root = createRoot(canvas as unknown as HTMLCanvasElement);
  await root.configure({ gl: gl as unknown as THREE.WebGLRenderer, size: SIZE, dpr: 1, frameloop: 'never', shadows: 'percentage', events: stageEvents, camera });
  let props = first;
  let state!: RootState;
  const show = async (next: Partial<P> = {}) => {
    props = { ...props, ...next };
    await act(async () => {
      state = root.render(createElement(Scene, props)).getState();
    });
  };
  await show();
  unmount = () => act(async () => root.unmount());

  let time = 0;
  /** Runs `count` 60 Hz frames, and says how many of them drew the shadows. */
  const frames = (count: number): number => {
    const before = shadowDraws;
    for (let i = 0; i < count; i++) advance((time += 1 / 60), true, state);
    return shadowDraws - before;
  };
  /** Sends the canvas a pointer event at the place where a point of the campus is on screen. */
  const point = (type: string, x: number, y: number, z: number, pointerType = 'mouse', detail = 0) => {
    const at = new THREE.Vector3(x, y, z).project(state.camera);
    const clientX = ((at.x + 1) / 2) * SIZE.width;
    const clientY = ((1 - at.y) / 2) * SIZE.height;
    canvas.dispatchEvent(Object.assign(new Event(type), { clientX, clientY, offsetX: clientX, offsetY: clientY, pointerId: 1, pointerType, buttons: 0, detail }));
  };
  /** `nth`: 2 for the second click of a double click. */
  const click = (x: number, y: number, z: number, pointerType = 'mouse', nth = 1) => {
    point('pointerdown', x, y, z, pointerType);
    point('pointerup', x, y, z, pointerType);
    point('click', x, y, z, pointerType, nth);
  };
  frames(1);
  return { canvas, compile, state: () => state, show, frames, point, click, close: () => unmount() };
}
