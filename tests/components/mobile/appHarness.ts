// The whole map page with the 3D scene swapped for plain buttons (the test files mock CampusCanvas and useCampus).
import { render } from '@testing-library/react';
import { createElement, type Ref, useImperativeHandle } from 'react';
import { vi } from 'vitest';
import MapApp from '@/components/MapApp';
import type { FloorScene } from '@/components/map/floor/scene';
import type { BuildingSummary } from '@/lib/map/buildings';
import type { SpotView } from '@/lib/service';
import { json } from '../../setup-dom';

interface SceneProps {
  summaries: Map<string, BuildingSummary>;
  onSelect(id: string | null, touch: boolean): void;
  floor: FloorScene | null;
  onFloor(id: string, floor: string): void;
  onLeaveFloor(): void;
  ref?: Ref<unknown>;
}

/** Hears of the map being sent back to the opening view. */
export const sceneHome = vi.fn();

const button = (name: string, onClick: () => void) => createElement('button', { key: name, type: 'button', onClick }, name);

/**
 * Stands in for the canvas: one button per building, which selects it as a click on its label would, one per floor, as a
 * click on that floor of the open building, and with a floor open, one for the map around it.
 */
export function Scene({ summaries, onSelect, floor, onFloor, onLeaveFloor, ref }: SceneProps) {
  useImperativeHandle(ref, () => ({ focusBuilding() {}, resetView() {}, goHome: sceneHome, refitFloor() {} }), []);
  return createElement(
    'div',
    { 'data-testid': 'scene', 'data-shows': floor?.key },
    [...summaries.keys()].map(id => button(`map ${id}`, () => onSelect(id, false))),
    [...summaries.values()].flatMap(s => s.floors.map(f => button(`map ${s.buildingId} ${f.floor}`, () => onFloor(s.buildingId, f.floor)))),
    floor ? button('map around the floor', onLeaveFloor) : null,
  );
}

/** `rooms`: what the live study rooms answer; without it they fail to load. */
export function openApp(spots: SpotView[], rooms?: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => (String(url).startsWith('/api/spots') ? json({ spots }) : String(url).startsWith('/api/rooms') && rooms ? json(rooms) : json({}, 500))),
  );
  return render(createElement(MapApp));
}
