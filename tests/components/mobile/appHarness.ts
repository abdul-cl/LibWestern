// The whole map page with the 3D scene swapped for plain buttons (the test files mock CampusCanvas and useCampus).
import { render } from '@testing-library/react';
import { createElement, type Ref, useImperativeHandle } from 'react';
import { vi } from 'vitest';
import MapApp from '@/components/MapApp';
import type { BuildingSummary } from '@/lib/map/buildings';
import type { SpotView } from '@/lib/service';
import { json } from '../../setup-dom';

interface SceneProps {
  summaries: Map<string, BuildingSummary>;
  onSelect(id: string | null, touch: boolean): void;
  ref?: Ref<unknown>;
}

/** Stands in for the canvas: one button per building, which selects it as a click on its label would. */
export function Scene({ summaries, onSelect, ref }: SceneProps) {
  useImperativeHandle(ref, () => ({ focusBuilding() {}, resetView() {} }), []);
  return createElement(
    'div',
    null,
    [...summaries.keys()].map(id => createElement('button', { key: id, type: 'button', onClick: () => onSelect(id, false) }, `map ${id}`)),
  );
}

export function openApp(spots: SpotView[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => (String(url).startsWith('/api/spots') ? json({ spots }) : json({}, 500))),
  );
  return render(createElement(MapApp));
}
