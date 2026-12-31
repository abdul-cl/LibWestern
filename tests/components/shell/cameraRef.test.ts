import { describe, expect, it, vi } from 'vitest';
import type { CampusHandle } from '@/components/map/CampusCanvas';
import { createCameraRef } from '@/components/shell/cameraRef';

const handle = () => ({ resetView: vi.fn(), goHome: vi.fn(), focusBuilding: vi.fn(), refitFloor: vi.fn() }) satisfies CampusHandle;

describe('createCameraRef', () => {
  it('asks the camera at once when the map is up', () => {
    const map = createCameraRef();
    const h = handle();
    map.current = h;
    map.bring('weldon', () => 0.2);
    expect(h.focusBuilding.mock.calls).toEqual([['weldon', { screenY: 0.2 }]]);
  });

  it('asks as soon as there is one, for the map as it is by then', () => {
    const map = createCameraRef();
    let y = 0.2;
    map.bring('weldon', () => y);
    y = 0.46;
    const h = handle();
    map.current = h;
    expect(h.focusBuilding.mock.calls).toEqual([['weldon', { screenY: 0.46 }]]);
  });

  it('asks again when the first handle is replaced: it came before the controls, and could move nothing', () => {
    const map = createCameraRef();
    map.bring('weldon', () => 0.2);
    map.current = handle();
    map.current = null;
    const able = handle();
    map.current = able;
    expect(able.focusBuilding).toHaveBeenCalledTimes(1);
  });

  it('brings only the last building asked for', () => {
    const map = createCameraRef();
    map.bring('weldon', () => 0.2);
    map.bring('taylor', () => 0.2);
    const h = handle();
    map.current = h;
    expect(h.focusBuilding.mock.calls).toEqual([['taylor', { screenY: 0.2 }]]);
  });

  it('leaves the opening view alone when the place closes before the map is up', () => {
    const map = createCameraRef();
    map.bring('weldon', () => 0.2);
    map.forget();
    const h = handle();
    map.current = h;
    expect(h.focusBuilding).not.toHaveBeenCalled();
  });

  it('never takes the map back from a reader who has touched it (new data makes new handles)', () => {
    const map = createCameraRef();
    map.current = handle();
    map.bring('weldon', () => 0.2);
    map.touched();
    const next = handle();
    map.current = next;
    expect(next.focusBuilding).not.toHaveBeenCalled();
  });

  it('but input while there is no map yet is not about the map', () => {
    const map = createCameraRef();
    map.bring('weldon', () => 0.2);
    map.touched();
    const h = handle();
    map.current = h;
    expect(h.focusBuilding).toHaveBeenCalledTimes(1);
  });

  it('asks nothing while the page cannot say where', () => {
    const map = createCameraRef();
    const h = handle();
    map.current = h;
    map.bring('weldon', () => null);
    expect(h.focusBuilding).not.toHaveBeenCalled();
  });

  it('is a plain ref to everyone else', () => {
    const map = createCameraRef();
    expect(map.current).toBeNull();
    const h = handle();
    map.current = h;
    expect(map.current).toBe(h);
    // React checks this before it fills a ref.
    expect(Object.hasOwn(map, 'current')).toBe(true);
  });
});
