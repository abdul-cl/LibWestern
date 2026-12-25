import { act, advance, createRoot, extend, type RootState } from '@react-three/fiber';
import { createElement, Fragment } from 'react';
import * as THREE from 'three';
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import Ground from '@/components/map/Ground';
import { paintOf } from '@/components/map/look';
import type { SpotMotion } from '@/components/map/motion';
import SceneryBuildings from '@/components/map/SceneryBuildings';
import { stageEvents, useSceneRouter } from '@/components/map/sceneEvents';
import StudyBuildings from '@/components/map/StudyBuildings';
import Sun from '@/components/map/Sun';
import { useStudyBuildings } from '@/components/map/useStudyBuildings';
import type { BuildingSummary } from '@/lib/map/buildings';
import { STATUS_COLORS, THEME } from '@/lib/map/theme';
import type { CampusBuilding, CampusData, XZ } from '@/lib/map/types';
import type { Estimate, Label } from '@/lib/types';

// The real scene in R3F, with a stand-in for the WebGL renderer: what it draws is for the browser to show, but when it
// moves, what it costs at rest, what it frees and what the pointer meets can be tested here.

// Node resolves R3F to its CommonJS build, which brings a second copy of three; the ES build shares ours.
vi.mock('@react-three/fiber', () => vi.importActual('../../../node_modules/@react-three/fiber/dist/react-three-fiber.esm.js'));

const block = (cx: number, cz: number, half: number): XZ[] => [[cx - half, cz - half], [cx + half, cz - half], [cx + half, cz + half], [cx - half, cz + half]];
const building = (osmId: string, ring: XZ[], height: number, buildingId?: string): CampusBuilding => ({ osmId, ring, height, levels: 3, campus: true, ...(buildingId ? { buildingId } : {}) });

/** Weldon in the middle, the law school beside it, and a tower to the south (towards the camera) in front of Weldon's east half. */
const CAMPUS: CampusData = {
  origin: { lat: 43, lng: -81 },
  bounds: { minX: -1600, maxX: 1700, minZ: -1000, maxZ: 1500 },
  buildings: [building('w1', block(0, 0, 30), 12, 'weldon'), building('w2', block(150, 0, 20), 12, 'law'), building('w3', block(25, 80, 15), 60)],
  roads: [],
  areas: [],
  generatedAt: '',
  attribution: '',
};

const estimate = (label: Label): Estimate => ({ status: 'open', percent: 50, label, confidence: 'low', why: [] });
const summary = (buildingId: string, ...labels: Label[]): BuildingSummary => ({
  buildingId,
  name: buildingId,
  multiFloor: labels.length > 1,
  floors: labels.map((label, i) => ({ floor: `${i + 1}`, level: i, spotIds: [], estimate: estimate(label), seats: 10 })),
  best: estimate(labels[0]),
  views: [],
});
const SUMMARIES = new Map([
  ['weldon', summary('weldon', 'Lots of space', 'Tight', 'Filling up')],
  ['law', summary('law', 'Filling up')],
]);

interface View {
  summaries: Map<string, BuildingSummary>;
  hoveredId: string | null;
  openId: string | null;
  chosenId: string | null;
  shadowMapSize: number;
}

const onHover = vi.fn();
const onSelect = vi.fn();
const motions = { current: new Map<string, SpotMotion>() };

function Scene({ summaries, hoveredId, openId, chosenId, shadowMapSize }: View) {
  const { spots } = useStudyBuildings(CAMPUS, summaries);
  const router = useSceneRouter(onHover, onSelect);
  return createElement(
    Fragment,
    null,
    createElement(Sun, { shadowMapSize }),
    createElement(Ground, { campus: CAMPUS, onClick: router.groundClick }),
    createElement(SceneryBuildings, { buildings: CAMPUS.buildings, bounds: CAMPUS.bounds, onClick: router.groundClick }),
    createElement(StudyBuildings, { spots, summaries, hoveredId, openId, chosenId, handlers: router.handlers, motions }),
  );
}

const SIZE = { width: 1000, height: 800, top: 0, left: 0 };
let unmount: () => Promise<void> = async () => {};

async function mount(first: Partial<View> = {}) {
  let shadowDraws = 0;
  const canvas = Object.assign(new EventTarget(), { style: {}, getBoundingClientRect: () => SIZE });
  const shadowMap = { enabled: false, type: 0, autoUpdate: true, needsUpdate: false };
  const gl = {
    domElement: canvas,
    shadowMap,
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
  await root.configure({
    gl: gl as unknown as THREE.WebGLRenderer,
    size: SIZE,
    dpr: 1,
    frameloop: 'never',
    shadows: 'percentage',
    events: stageEvents,
    camera: { position: [0, 160, 420], fov: 40, near: 3, far: 9000 },
  });
  let view: View = { summaries: SUMMARIES, hoveredId: null, openId: null, chosenId: null, shadowMapSize: 4096, ...first };
  let state!: RootState;
  const show = async (next: Partial<View> = {}) => {
    view = { ...view, ...next };
    await act(async () => {
      state = root.render(createElement(Scene, view)).getState();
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
  const point = (type: string, x: number, y: number, z: number, pointerType = 'mouse') => {
    const at = new THREE.Vector3(x, y, z).project(state.camera);
    const clientX = ((at.x + 1) / 2) * SIZE.width;
    const clientY = ((1 - at.y) / 2) * SIZE.height;
    canvas.dispatchEvent(Object.assign(new Event(type), { clientX, clientY, offsetX: clientX, offsetY: clientY, pointerId: 1, pointerType }));
  };
  const click = (x: number, y: number, z: number, pointerType = 'mouse') => {
    point('pointerdown', x, y, z, pointerType);
    point('pointerup', x, y, z, pointerType);
    point('click', x, y, z, pointerType);
  };
  frames(1);
  return { canvas, state: () => state, show, frames, point, click };
}

type Board = THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial | THREE.MeshLambertMaterial[]>;

/** The drawn solids of a study building: `i` counts them in the order of CAMPUS. */
function boards(state: RootState, i: number): Board[] {
  const out: Board[] = [];
  const all = state.scene.children.filter(c => c instanceof THREE.Group);
  all[all.length - 2 + i].traverse(o => {
    if (o instanceof THREE.Mesh && o.castShadow) out.push(o as Board);
  });
  return out;
}
const materials = (bs: Board[]): THREE.MeshLambertMaterial[] => bs.flatMap(b => b.material);
const hex = (c: THREE.Color): string => c.getHexString();

/** The visitor asked their system for less motion. */
let stillness = false;

beforeAll(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('window', { matchMedia: () => ({ matches: stillness }) });
  extend(THREE as never);
});

beforeEach(() => {
  stillness = false;
  // R3F still makes a THREE.Clock, which three warns about.
  const { warn } = console;
  vi.spyOn(console, 'warn').mockImplementation((...args) => {
    if (!String(args[0]).startsWith('THREE.Clock')) warn(...args);
  });
});

afterEach(async () => {
  await unmount();
  vi.restoreAllMocks();
  onHover.mockClear();
  onSelect.mockClear();
});

describe('shadows', () => {
  test('are drawn once, then only while something that casts one changes', async () => {
    const { canvas, show, frames } = await mount();
    expect(frames(60)).toBe(0); // the first frame, in mount, drew them

    await show({ hoveredId: 'weldon' });
    expect(frames(60)).toBe(0);
    await show({ openId: 'weldon', chosenId: 'weldon' });
    expect(frames(60)).toBeGreaterThan(5); // floors coming apart
    expect(frames(60)).toBe(0);
    await show({ hoveredId: null, openId: null, chosenId: null });
    expect(frames(60)).toBeGreaterThan(5);
    expect(frames(60)).toBe(0);

    await show({ openId: 'law', chosenId: 'law' }); // one floor: only its colour and outline change
    expect(frames(60)).toBe(0);
    await show({ shadowMapSize: 2048 });
    expect(frames(60)).toBe(1);
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(frames(60)).toBe(1);
  });

  test('are drawn again when live data turns a block into floors, and not when only its colours change', async () => {
    const { show, frames } = await mount({ summaries: new Map() });
    expect(frames(10)).toBe(0);
    await show({ summaries: SUMMARIES });
    expect(frames(10)).toBe(1);
    await show({ summaries: new Map([...SUMMARIES, ['weldon', summary('weldon', 'Tight', 'Tight', 'Tight')]]) });
    expect(frames(10)).toBe(0);
  });
});

describe('study buildings', () => {
  test('share one frame callback, which does nothing while they are at rest', async () => {
    const { state, show, frames } = await mount();
    frames(60);
    expect(state().internal.subscribers).toHaveLength(1);
    const painted = vi.spyOn(THREE.Color.prototype, 'lerpColors');
    frames(60);
    expect(painted).not.toHaveBeenCalled();
    await show({ hoveredId: 'law' });
    painted.mockClear();
    frames(1);
    expect(painted).toHaveBeenCalledTimes(2); // the law school's roof and walls, and nothing of Weldon's
  });

  test('show each floor in its status colour under a sand roof, and a single floor on its roof', async () => {
    const { state } = await mount();
    const [first, second, third] = boards(state(), 0);
    expect(hex((first.material as THREE.MeshLambertMaterial).color)).toBe(STATUS_COLORS['Lots of space'].slice(1));
    expect(hex((second.material as THREE.MeshLambertMaterial).color)).toBe(STATUS_COLORS.Tight.slice(1));
    expect(materials([third]).map(m => hex(m.color))).toEqual([THEME.spot.slice(1), STATUS_COLORS['Filling up'].slice(1)]);
    expect(materials(boards(state(), 1)).map(m => hex(m.color))).toEqual([STATUS_COLORS['Filling up'].slice(1), THEME.spot.slice(1)]);
  });

  test('new data keeps a building under the pointer lightened, at once', async () => {
    const { state, show, frames } = await mount({ hoveredId: 'law' });
    frames(60);
    await show({ summaries: new Map([...SUMMARIES, ['law', summary('law', 'Tight')]]) });
    expect(hex(materials(boards(state(), 1))[0].color)).toBe(hex(paintOf(STATUS_COLORS.Tight).light));
  });

  test('floors come apart over several frames, or at once for someone who asked for less motion', async () => {
    const { show, frames } = await mount();
    const explode = () => motions.current.get('weldon')!.explode;
    await show({ openId: 'weldon' });
    frames(1);
    expect(explode()).toBeGreaterThan(0);
    expect(explode()).toBeLessThan(0.5);
    frames(60);
    expect(explode()).toBe(1);
    stillness = true;
    await show({ openId: null });
    expect(frames(1)).toBe(1); // with their shadows
    expect(explode()).toBe(0);
  });

  test('only the chosen one has its outline on the ground', async () => {
    const { state, show, frames } = await mount();
    const outlines = () => {
      let shown = 0;
      state().scene.traverseVisible(o => {
        if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshBasicMaterial && o.material.opacity > 0) shown++;
      });
      return shown;
    };
    expect(outlines()).toBe(0);
    await show({ hoveredId: 'weldon', openId: 'weldon' }); // a hover preview
    frames(60);
    expect(outlines()).toBe(0);
    await show({ chosenId: 'weldon' });
    frames(60);
    expect(outlines()).toBe(1);
    await show({ hoveredId: null, openId: null, chosenId: null });
    frames(60);
    expect(outlines()).toBe(0);
  });

  test('free the materials they stop using, and their shapes only when they go', async () => {
    const { state, show } = await mount();
    const before = boards(state(), 0);
    const freed = vi.fn();
    const shapeFreed = vi.fn();
    for (const m of materials(before)) m.addEventListener('dispose', freed);
    before[0].geometry.addEventListener('dispose', shapeFreed);
    const count = materials(before).length;
    await show({ summaries: new Map() }); // floors become one plain block
    expect(freed).toHaveBeenCalledTimes(count);
    expect(shapeFreed).not.toHaveBeenCalled();
    const after = materials(boards(state(), 0));
    for (const m of after) m.addEventListener('dispose', freed);
    await unmount();
    expect(freed).toHaveBeenCalledTimes(count + after.length);
    expect(shapeFreed).toHaveBeenCalledTimes(1);
  });
});

describe('pointing at the campus', () => {
  // The tower covers this part of Weldon's roof from where the camera is; the other half of the roof is in the open.
  const HIDDEN: [number, number, number] = [18, 12, 10];
  const OPEN: [number, number, number] = [-20, 12, 10];

  test('a study building behind a taller plain one is not hovered through it', async () => {
    const { point } = await mount();
    point('pointermove', ...OPEN);
    expect(onHover).toHaveBeenLastCalledWith('weldon');
    point('pointermove', ...HIDDEN);
    expect(onHover).toHaveBeenLastCalledWith(null);
    point('pointermove', ...OPEN);
    expect(onHover).toHaveBeenLastCalledWith('weldon');
  });

  test('a click or tap on the plain building is one on the map, not on the study building behind it', async () => {
    const { click } = await mount();
    click(...OPEN);
    expect(onSelect).toHaveBeenLastCalledWith('weldon', false);
    click(...HIDDEN);
    expect(onSelect).toHaveBeenLastCalledWith(null, false);
    click(...OPEN, 'touch');
    expect(onSelect).toHaveBeenLastCalledWith('weldon', true);
    click(...HIDDEN, 'touch');
    expect(onSelect).toHaveBeenLastCalledWith(null, true);
    expect(onSelect).toHaveBeenCalledTimes(4);
  });

  test('a study building in front of a plain one still takes the pointer', async () => {
    const { point, click } = await mount();
    point('pointermove', 150, 12, 0);
    expect(onHover).toHaveBeenLastCalledWith('law');
    click(150, 12, 0);
    expect(onSelect).toHaveBeenLastCalledWith('law', false);
    click(-300, 0, 0); // bare ground
    expect(onSelect).toHaveBeenLastCalledWith(null, false);
  });
});
