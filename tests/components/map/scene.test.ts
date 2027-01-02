import { act, type RootState } from '@react-three/fiber';
import { createElement, Fragment } from 'react';
import * as THREE from 'three';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { createFloorFocus } from '@/components/floor/focus';
import Ground from '@/components/map/Ground';
import { LIGHTENED, paintOf } from '@/components/map/look';
import type { SpotMotion } from '@/components/map/motion';
import SceneryBuildings from '@/components/map/SceneryBuildings';
import { useSceneRouter } from '@/components/map/sceneEvents';
import StudyBuildings from '@/components/map/StudyBuildings';
import Sun from '@/components/map/Sun';
import { useStudyBuildings } from '@/components/map/useStudyBuildings';
import type { BuildingSummary } from '@/lib/map/buildings';
import { SLAB_GAP } from '@/lib/map/geometry';
import { STATUS_COLORS } from '@/lib/map/theme';
import type { CampusBuilding, CampusData, XZ } from '@/lib/map/types';
import type { Estimate, Label } from '@/lib/types';
import { motion, openStage, setTheStage } from './stage';

vi.mock('@react-three/fiber', () => vi.importActual('../../../node_modules/@react-three/fiber/dist/react-three-fiber.esm.js'));

const block = (cx: number, cz: number, half: number): XZ[] => [[cx - half, cz - half], [cx + half, cz - half], [cx + half, cz + half], [cx - half, cz + half]];
const building = (osmId: string, ring: XZ[], height: number, buildingId?: string): CampusBuilding => ({ osmId, ring, height, levels: 3, campus: true, ...(buildingId ? { buildingId } : {}) });

/** Weldon in the middle, the law school beside it, and a tower to the south (towards the camera) in front of Weldon's east half. */
const CAMPUS: CampusData = {
  origin: { lat: 43, lng: -81 },
  bounds: { minX: -1600, maxX: 1700, minZ: -1000, maxZ: 1500 },
  buildings: [building('w1', block(0, 0, 30), 12, 'weldon'), building('w2', block(150, 0, 20), 18, 'law'), building('w3', block(25, 80, 15), 60)],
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
  floors: labels.map((label, i) => ({ floor: `${i + 1}`, level: i, spotIds: [], estimate: estimate(label), hours: estimate(label), seats: 10 })),
  best: estimate(labels[0]),
  hours: estimate(labels[0]),
  views: [],
});
const SUMMARIES = new Map([
  ['weldon', summary('weldon', 'Lots of space', 'Tight', 'Some space')],
  ['law', summary('law', 'Some space')],
]);

interface View {
  summaries: Map<string, BuildingSummary>;
  hoveredId: string | null;
  openId: string | null;
  shadowMapSize: number;
}

const onHover = vi.fn();
const onSelect = vi.fn();
const onFloor = vi.fn();
const floors = createFloorFocus();
const motions = { current: new Map<string, SpotMotion>() };

function Scene({ summaries, hoveredId, openId, shadowMapSize }: View) {
  const { spots } = useStudyBuildings(CAMPUS, summaries);
  const router = useSceneRouter({ onHover, onSelect, onFloor });
  return createElement(
    Fragment,
    null,
    createElement(Sun, { shadowMapSize }),
    createElement(Ground, { campus: CAMPUS, onClick: router.groundClick }),
    createElement(SceneryBuildings, { buildings: CAMPUS.buildings, bounds: CAMPUS.bounds, onClick: router.groundClick }),
    createElement(StudyBuildings, { spots, summaries, hoveredId, openId, handlers: router.handlers, motions, floors }),
  );
}

const mount = (first: Partial<View> = {}) => openStage<View>(Scene, { summaries: SUMMARIES, hoveredId: null, openId: null, shadowMapSize: 4096, ...first });

type Board = THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;

/** The drawn solids of a study building: `i` counts them in the order of CAMPUS. */
function boards(state: RootState, i: number): Board[] {
  const out: Board[] = [];
  const all = state.scene.children.filter(c => c instanceof THREE.Group);
  all[all.length - 2 + i].traverse(o => {
    if (o instanceof THREE.Mesh && o.castShadow) out.push(o as Board);
  });
  return out;
}
/** What the shader of a floor is told, asked for as three does. */
function told({ material }: Board) {
  const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' };
  material.onBeforeCompile(shader as never, undefined as never);
  return shader.uniforms as { uRoof: { value: THREE.Color }; uInset: { value: THREE.DataTexture } } & Record<'uOpen' | 'uLit' | 'uFoot' | 'uStoreys', { value: number }>;
}
const hex = (c: THREE.Color): string => c.getHexString();

setTheStage();
afterEach(() => {
  onHover.mockClear();
  onSelect.mockClear();
  onFloor.mockClear();
  floors.point(null);
});

describe('shadows', () => {
  test('are drawn once, then only while something that casts one changes', async () => {
    const { canvas, show, frames } = await mount();
    expect(frames(60)).toBe(0); // the first frame, in mount, drew them

    await show({ hoveredId: 'weldon' });
    expect(frames(60)).toBe(0);
    await show({ openId: 'weldon' });
    expect(frames(60)).toBeGreaterThan(5); // floors coming apart
    expect(frames(60)).toBe(0);
    await show({ hoveredId: null, openId: null });
    expect(frames(60)).toBeGreaterThan(5);
    expect(frames(60)).toBe(0);

    await show({ openId: 'law' }); // one floor: only its colour and outline change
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
    expect(painted).toHaveBeenCalledTimes(2); // the walls and roof of the law school's one floor, and nothing of Weldon's
  });

  /** What a building's floors are painted, bottom to top: their walls, and the roof over the top one. */
  const shown = (state: RootState, i: number) => {
    const floors = boards(state, i);
    return { walls: floors.map(b => `#${hex(b.material.color)}`), roof: `#${hex(told(floors.at(-1)!).uRoof.value)}` };
  };
  const all = (label: Label, floors = 1) => ({ walls: Array(floors).fill(STATUS_COLORS[label]), roof: STATUS_COLORS[label] });

  test('show the colour of each floor on its walls, and that of the top one on the roof, together and apart', async () => {
    const { state, show, frames } = await mount();
    const closed = { walls: [STATUS_COLORS['Lots of space'], STATUS_COLORS.Tight, STATUS_COLORS['Some space']], roof: STATUS_COLORS['Some space'] };
    expect(shown(state(), 0)).toEqual(closed);
    expect(shown(state(), 1)).toEqual(all('Some space'));
    await show({ openId: 'weldon' });
    frames(60);
    const light = (label: Label) => `#${paintOf(STATUS_COLORS[label]).clone().multiplyScalar(1 + (LIGHTENED - 1) * 0.7).getHexString()}`; // open, so a little lightened
    expect(shown(state(), 0)).toEqual({ walls: [light('Lots of space'), light('Tight'), light('Some space')], roof: light('Some space') });
    await show({ openId: null });
    frames(60);
    expect(shown(state(), 0)).toEqual(closed);
  });

  test('when the top floor is kept for others, the roof goes with the one below it until the floors come apart', async () => {
    const weldon = summary('weldon', 'Lots of space', 'Tight', 'Some space');
    weldon.floors[2].keptFor = { who: 'Law students' };
    const { state, show, frames } = await mount({ summaries: new Map([...SUMMARIES, ['weldon', weldon] as const]) });
    expect(shown(state(), 0).roof).toBe(STATUS_COLORS.Tight);
    await show({ openId: 'weldon' });
    frames(60);
    const { walls, roof } = shown(state(), 0);
    expect(roof).toBe(walls[2]);
    expect(roof).not.toBe(walls[1]);
  });

  /** How far the law school's colour is on the way from one label's to another's. */
  const way = (state: RootState, from: Label, to: Label) => {
    const [board] = boards(state, 1);
    const walls = board.material.color.g;
    expect(told(board).uRoof.value.g).toBe(walls);
    const [a, b] = [from, to].map(l => paintOf(STATUS_COLORS[l]).g);
    return (walls - a) / (b - a);
  };
  const law = (label: Label) => new Map([...SUMMARIES, ['law', summary('law', label)] as const]);

  test('turn to new colours over several frames, from those they had', async () => {
    const { state, show, frames } = await mount({ summaries: new Map() });
    expect([shown(state(), 0), shown(state(), 1)]).toEqual([all('Unknown'), all('Unknown')]); // no live data yet
    await show({ summaries: law('Lots of space') });
    expect(way(state(), 'Unknown', 'Lots of space')).toBeCloseTo(0, 5);
    expect(shown(state(), 0)).toEqual(all('Unknown', 3));
    frames(80);
    expect(shown(state(), 0).walls).toEqual([STATUS_COLORS['Lots of space'], STATUS_COLORS.Tight, STATUS_COLORS['Some space']]);
    expect(shown(state(), 1)).toEqual(all('Lots of space'));
    await show({ summaries: law('Very unlikely') });
    frames(1);
    expect(way(state(), 'Lots of space', 'Very unlikely')).toBeGreaterThan(0);
    expect(way(state(), 'Lots of space', 'Very unlikely')).toBeLessThan(0.2);
    frames(80);
    expect(shown(state(), 1)).toEqual(all('Very unlikely'));
  });

  test('go on from the colour on the screen when more news comes half way', async () => {
    const { state, show, frames } = await mount({ summaries: law('Lots of space') });
    await show({ summaries: law('Very unlikely') });
    frames(6);
    const half = way(state(), 'Lots of space', 'Very unlikely');
    expect(half).toBeGreaterThan(0.3);
    await show({ summaries: law('Very unlikely') }); // the same again
    expect(way(state(), 'Lots of space', 'Very unlikely')).toBeCloseTo(half, 5);
    await show({ summaries: law('Lots of space') }); // and back, before a frame
    expect(way(state(), 'Lots of space', 'Very unlikely')).toBeCloseTo(half, 5);
    frames(1);
    expect(way(state(), 'Lots of space', 'Very unlikely')).toBeLessThan(half);
    frames(80);
    expect(shown(state(), 1)).toEqual(all('Lots of space'));
  });

  test('change at once for someone who asked for less motion', async () => {
    const { state, show, frames } = await mount();
    motion.less = true;
    await show({ summaries: law('Tight') });
    frames(1);
    expect(shown(state(), 1)).toEqual(all('Tight'));
  });

  test('have one roof in the open, each floor its own once they are apart, and light up the edges of the one pointed at', async () => {
    const { state, show, frames } = await mount();
    const weldon = (what: 'uOpen' | 'uLit' | 'uFoot') => boards(state(), 0).map(b => told(b)[what].value);
    expect(weldon('uOpen')).toEqual([0, 0, 1]);
    expect(weldon('uFoot')).toEqual([1, 0, 0]);
    expect(told(boards(state(), 1)[0])).toMatchObject({ uOpen: { value: 1 }, uFoot: { value: 1 } }); // the law school: one block
    await show({ openId: 'weldon' });
    frames(60);
    expect(weldon('uOpen')).toEqual([1, 1, 1]);
    expect(weldon('uLit')).toEqual([0, 0, 0]);
    await act(async () => floors.point('2'));
    expect(weldon('uLit')).toEqual([0, 1, 0]);
  });

  test('have a faint line between the storeys of one that is taller than a storey', async () => {
    const { state, show } = await mount();
    const storeys = (i: number) => boards(state(), i).map(b => told(b).uStoreys.value);
    expect(storeys(0)).toEqual([1, 1, 1]); // 4 m each
    expect(storeys(1)).toEqual([4]); // all of its 18 m
    await show({ summaries: new Map([...SUMMARIES, ['law', summary('law', 'Lots of space', 'Tight')]]) });
    expect(storeys(1)).toEqual([2, 2]);
  });

  test('the same news again moves nothing', async () => {
    const { show, frames } = await mount();
    frames(80);
    const painted = vi.spyOn(THREE.Color.prototype, 'lerpColors');
    await show({ summaries: new Map([...SUMMARIES].map(([id, s]) => [id, { ...s }])) });
    painted.mockClear();
    frames(10);
    expect(painted).not.toHaveBeenCalled();
  });

  test('new data keeps a building under the pointer lightened', async () => {
    const { state, show, frames } = await mount({ hoveredId: 'law' });
    frames(60);
    await show({ summaries: new Map([...SUMMARIES, ['law', summary('law', 'Tight')]]) });
    frames(80);
    const light = `#${paintOf(STATUS_COLORS.Tight).clone().multiplyScalar(LIGHTENED).getHexString()}`;
    expect(shown(state(), 1)).toEqual({ walls: [light], roof: light });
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
    motion.less = true;
    await show({ openId: null });
    expect(frames(1)).toBe(1); // with their shadows
    expect(explode()).toBe(0);
  });

  test('only the open one has its outline on the ground', async () => {
    const { state, show, frames } = await mount();
    const outlines = () => {
      let shown = 0;
      state().scene.traverseVisible(o => {
        if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshBasicMaterial && o.material.opacity > 0) shown++;
      });
      return shown;
    };
    expect(outlines()).toBe(0);
    await show({ hoveredId: 'weldon' });
    frames(60);
    expect(outlines()).toBe(0);
    await show({ openId: 'weldon' });
    frames(60);
    expect(outlines()).toBe(1);
    await show({ hoveredId: null, openId: null });
    frames(60);
    expect(outlines()).toBe(0);
  });

  test('free the materials they stop using, and their shapes only when they go', async () => {
    const { state, show, close } = await mount();
    const before = boards(state(), 0);
    const freed = vi.fn();
    const shapeFreed = vi.fn();
    for (const b of before) b.material.addEventListener('dispose', freed);
    const shapes = new Set(before.flatMap(b => [b.geometry, told(b).uInset.value]));
    expect(shapes.size).toBe(2); // the floors share their solid and the map of its roof
    for (const shape of shapes) (shape as THREE.EventDispatcher<{ dispose: object }>).addEventListener('dispose', shapeFreed);
    await show({ summaries: new Map() }); // floors become one plain block
    expect(freed).toHaveBeenCalledTimes(before.length);
    expect(shapeFreed).not.toHaveBeenCalled();
    const after = boards(state(), 0);
    for (const b of after) b.material.addEventListener('dispose', freed);
    await close();
    expect(freed).toHaveBeenCalledTimes(before.length + after.length);
    expect(shapeFreed).toHaveBeenCalledTimes(2);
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

describe('pointing at the floors of a building', () => {
  // On the south face, towards the camera, half way up each floor with the floors apart (12 m in three, SLAB_GAP between).
  const face = (i: number): [number, number, number] => [-20, 2 + i * (4 + SLAB_GAP), 30];

  test('once it is open, the one under the pointer lights up, and a click opens it', async () => {
    const { point, click, frames } = await mount({ openId: 'weldon' });
    frames(60);
    for (const i of [0, 1, 2]) {
      point('pointermove', ...face(i));
      expect(floors.pointed()).toBe(`${i + 1}`);
      click(...face(i));
      expect(onFloor).toHaveBeenLastCalledWith('weldon', `${i + 1}`);
    }
    expect(onSelect).not.toHaveBeenCalled();
    point('pointermove', -300, 0, 0);
    expect(floors.pointed()).toBeNull();
  });

  test('before that they stay together under the pointer, and a click anywhere on it opens the building', async () => {
    const { point, click, frames } = await mount({ hoveredId: 'weldon' });
    frames(60);
    expect(motions.current.get('weldon')!.explode).toBe(0);
    point('pointermove', -20, 6, 30);
    expect(floors.pointed()).toBeNull();
    click(-20, 6, 30);
    expect(onSelect).toHaveBeenLastCalledWith('weldon', false);
    expect(onFloor).not.toHaveBeenCalled();
  });

  test('the second half of the double click that opened the building opens no floor', async () => {
    const { click, frames } = await mount({ openId: 'weldon' });
    frames(60);
    click(...face(1), 'mouse', 2);
    expect(onFloor).not.toHaveBeenCalled();
    expect(onSelect).not.toHaveBeenCalled();
  });

  test('a finger opens a floor too, but lights nothing up', async () => {
    const { point, click, frames } = await mount({ openId: 'weldon' });
    frames(60);
    point('pointermove', ...face(1), 'touch');
    expect(floors.pointed()).toBeNull();
    click(...face(1), 'touch');
    expect(onFloor).toHaveBeenLastCalledWith('weldon', '2');
  });

  test('one that is pointed at in the list lights up on the building, and the others hold back', async () => {
    const { state, frames } = await mount({ openId: 'weldon' });
    frames(60);
    const light = () => boards(state(), 0).map(({ material: { color } }) => color.r + color.g + color.b);
    const before = light();
    await act(async () => floors.point('2'));
    frames(60);
    expect(light().map((l, i) => Math.sign(l - before[i]))).toEqual([-1, 1, -1]);
    await act(async () => floors.point(null));
    frames(60);
    expect(light()).toEqual(before);
  });
});
