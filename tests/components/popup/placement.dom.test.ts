// @vitest-environment jsdom
import { spotView } from '../../setup-dom';
import { act, render } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { coversOf } from '@/components/map/covers';
import BuildingPopup from '@/components/popup/BuildingPopup';
import { createAnchorStore } from '@/lib/map/anchors';
import { groupByBuilding } from '@/lib/map/buildings';

vi.mock('@/components/place/PlaceSections', () => ({ default: () => null }));

/** jsdom has no layout. The sizes placement reads: a popup 412px tall in a layer 8px inside a 1280 x 748 map. */
const BOXES: Record<string, { left: number; top: number; width: number; height: number }> = {
  'popup-layer': { left: 8, top: 8, width: 1264, height: 664 },
  popup: { left: 0, top: 0, width: 352, height: 412 },
  popup__head: { left: 0, top: 0, width: 350, height: 110 },
  popup__body: { left: 0, top: 0, width: 350, height: 300 },
};

function layout() {
  const box = (el: HTMLElement) => BOXES[el.classList[0]];
  for (const [read, side] of [['offsetLeft', 'left'], ['offsetTop', 'top'], ['offsetWidth', 'width'], ['offsetHeight', 'height']] as const) {
    vi.spyOn(HTMLElement.prototype, read, 'get').mockImplementation(function (this: HTMLElement) {
      return box(this)?.[side] ?? 0;
    });
  }
  vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(function (this: HTMLElement) {
    return this.parentElement;
  });
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(1280);
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(748);
}

/** Weldon's popup, open and pinned, with its building's anchor at (x, y). */
function open(x: number, y: number) {
  layout();
  const anchors = createAnchorStore();
  const put = (ax: number, ay: number) => {
    anchors.setAnchor('weldon', { x: ax, y: ay, onScreen: true, behind: false });
    anchors.flush();
  };
  put(x, y);
  const noop = () => {};
  const [summary] = groupByBuilding([spotView({ id: 'weldon', name: 'D.B. Weldon Library', shortName: 'Weldon' }, 62)]).values();
  const { container, unmount } = render(
    createElement(BuildingPopup, {
      buildingId: 'weldon',
      summary,
      viewsAt: '2027-01-12T14:00',
      at: '2027-01-12T14:00',
      loading: false,
      error: null,
      pinned: true,
      coarse: false,
      glideTo: null,
      away: false,
      doors: null,
      anchors,
      onClose: noop,
      onPointerEnter: noop,
      onPointerLeave: noop,
      onPress: noop,
    }),
  );
  const popup = container.querySelector<HTMLElement>('.popup')!;
  /** Where it was put: px from its layer's corner. */
  const at = () => /translate3d\((-?[\d.]+)px, (-?[\d.]+)px/.exec(popup.style.transform)!.slice(1).map(Number);
  return { popup, at, move: (ax: number, ay: number) => act(() => put(ax, ay)), over: () => coversOf(anchors).boxes, close: unmount };
}

afterEach(() => vi.restoreAllMocks());

describe('where the popup is put', () => {
  test('beside its building, following it', () => {
    const { popup, at, move } = open(640, 500);
    expect(popup.dataset.side).toBe('above');
    expect(at()).toEqual([640 - 176 - 8, 500 - 14 - 412 - 8]);
    move(700, 520);
    expect(at()).toEqual([700 - 176 - 8, 520 - 14 - 412 - 8]);
  });

  test('the map knows what it lies over, for as long as it is open', () => {
    const { over, move, close } = open(640, 500);
    expect(over()).toEqual([{ left: 464, top: 74, right: 816, bottom: 486 }]);
    move(700, 520);
    expect(over()).toEqual([{ left: 524, top: 94, right: 876, bottom: 506 }]);
    close();
    expect(over()).toEqual([]);
  });

  test('on whole screen pixels whatever the scale, so its text and hairlines stay sharp and nothing shows round its edges', () => {
    for (const scale of [1.25, 1.5, 1.75]) {
      vi.stubGlobal('devicePixelRatio', scale);
      const { at, move } = open(640, 500);
      for (let i = 0; i < 8; i++) {
        move(640 + i, 500 + i);
        for (const px of at()) expect(Math.abs(px * scale - Math.round(px * scale))).toBeLessThan(0.01);
      }
    }
  });
});
