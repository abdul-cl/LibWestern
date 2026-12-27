// @vitest-environment jsdom
import '../../setup-dom';
import { render } from '@testing-library/react';
import { createElement } from 'react';
import { expect, test, vi } from 'vitest';
import { createFloorFocus } from '@/components/floor/focus';
import FloorTags from '@/components/map/floor/FloorTags';
import type { FloorScene } from '@/components/map/floor/scene';
import type { TagBoard } from '@/components/map/floor/tagBoard';
import { type FloorNow, floorNow } from '@/lib/floors/now';
import type { FloorPlan, PlanArea } from '@/lib/floors/types';

const area = (id: string, x: number): PlanArea => ({ id, name: `${id} tables`, seating: 'tables', pieces: [['table', x, 5, 0, 1.8, 1, 4]] });
const PLAN: FloorPlan = { floor: 'Main', basis: 'plan', outline: [[0, 0], [40, 0], [40, 30], [0, 30]], walls: [], blocks: [], sources: [], rooms: [], areas: [area('open', 5), area('kept', 15), area('shut', 25), area('other', 35)] };

test('only a part of the floor with a figure, or a word or a lock in its place, has something shorter to show than its name', () => {
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(40);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(20);
  const limits: FloorNow['limits'] = new Map([['kept', { who: 'Law students', mine: false }]]);
  const closed: FloorNow['closed'] = new Map([['shut', { status: 'closed', percent: null, label: 'Closed', confidence: 'low', why: [] }]]);
  const now = floorNow(PLAN, new Map([['open', 0.5]]), limits, [], closed);
  const scene = { key: 'weldon/Main', buildingId: 'weldon', frame: { x: 0, z: 0, turn: 0 }, now, free: () => ({}) } as unknown as FloorScene;
  const board: TagBoard = new Map();
  render(createElement(FloorTags, { scene, focus: createFloorFocus(), board }));
  expect(Object.fromEntries(Array.from(board, ([key, { tag }]) => [key, tag.short.w]))).toEqual({ 'area/open': 40, 'area/kept': 40, 'area/shut': 40, 'area/other': 0 });
  vi.restoreAllMocks();
});
