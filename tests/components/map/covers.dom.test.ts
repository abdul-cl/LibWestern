// @vitest-environment jsdom
import '../../setup-dom';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { coverControls, coversOf } from '@/components/map/covers';
import { createAnchorStore } from '@/lib/map/anchors';

/** Where things are on the page (px): left, top, width, height. The map starts below a 53px bar. */
const RECTS: Record<string, [number, number, number, number]> = {
  'edge-pointers': [0, 53, 1280, 671],
  legend: [12, 728, 310, 46],
  'reset-view': [1228, 732, 40, 40],
  attribution: [14, 779, 172, 15],
  'topbar-note': [1264, 53, 0, 0],
};

let resized: () => void = () => {};

beforeEach(() => {
  document.body.innerHTML = `
    <div class="app">
      <p class="topbar-note"></p>
      <div class="map-wrap">
        <div class="map-stage"><div class="edge-pointers"></div></div>
        <div class="legend"></div>
        <button class="reset-view"></button>
        <p class="attribution"></p>
      </div>
    </div>`;
  RECTS['map-stage'] = [0, 53, 1280, 747];
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const [x, y, width, height] = RECTS[this.classList[0]];
    return new DOMRect(x, y, width, height);
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(run: () => void) {
        resized = run;
      }
      observe() {}
      disconnect() {
        resized = () => {};
      }
    },
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

const stage = () => document.querySelector<HTMLElement>('.map-stage')!;

describe('what lies over the map', () => {
  test('is shared by all that use the same anchors, and tells the listener of every change', () => {
    const anchors = createAnchorStore();
    const covers = coversOf(anchors);
    expect(coversOf(anchors)).toBe(covers);
    expect(coversOf(createAnchorStore())).not.toBe(covers);
    const changed = vi.fn();
    const stop = covers.onChange(changed);
    const popup = {};
    const box = { left: 10, top: 20, right: 30, bottom: 40 };
    covers.put(popup, box);
    covers.put(popup, box); // it moved
    expect(covers.boxes).toEqual([box]);
    covers.put(popup, null);
    expect(covers.boxes).toEqual([]);
    expect(changed).toHaveBeenCalledTimes(3);
    stop();
    covers.put(popup, box);
    expect(changed).toHaveBeenCalledTimes(3);
  });

  test('the key, Reset view and the credit are over it for good, in px down and across the map', () => {
    const covers = coversOf(createAnchorStore());
    const stop = coverControls(stage(), covers);
    expect(covers.boxes).toEqual([
      { left: 12, top: 675, right: 322, bottom: 721 },
      { left: 1228, top: 679, right: 1268, bottom: 719 },
      { left: 14, top: 726, right: 186, bottom: 741 },
    ]);
    stop();
    expect(covers.boxes).toEqual([]);
  });

  test('they are measured again when the map or one of them changes size; the top bar\'s note counts only while it says something', () => {
    const covers = coversOf(createAnchorStore());
    const stop = coverControls(stage(), covers);
    RECTS['topbar-note'] = [980, 53, 284, 32];
    resized();
    expect(covers.boxes).toContainEqual({ left: 980, top: 0, right: 1264, bottom: 32 });
    RECTS['topbar-note'] = [1264, 53, 0, 0];
    resized();
    expect(covers.boxes).toHaveLength(3);
    stop();
  });
});
