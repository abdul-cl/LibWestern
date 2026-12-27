// @vitest-environment jsdom
import { spotView } from '../../setup-dom';
import { act, render } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { coversOf } from '@/components/map/covers';
import BuildingPopup from '@/components/popup/BuildingPopup';
import { createAnchorStore } from '@/lib/map/anchors';
import { groupByBuilding } from '@/lib/map/buildings';

vi.mock('@/components/place/PlaceSections', () => ({ default: () => createElement('div', { className: 'psec__body' }) }));

/** jsdom has no layout. The sizes placement reads: a popup 412px tall, its one section closed, in a layer 8px inside a 1280 x 748 map. */
const BOXES: Record<string, { left: number; top: number; width: number; height: number }> = {
  'popup-layer': { left: 8, top: 8, width: 1264, height: 664 },
  popup: { left: 0, top: 0, width: 352, height: 412 },
  popup__head: { left: 0, top: 0, width: 350, height: 110 },
  popup__body: { left: 0, top: 0, width: 350, height: 300 },
  psec__body: { left: 0, top: 0, width: 350, height: 0 },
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

/** Weldon's popup, open and pinned, with its building's box at (x, y). It is 160 x 120. */
function open(x: number, y: number, framed = true) {
  layout();
  const anchors = createAnchorStore();
  const put = (left: number, top: number, framed = true) => {
    anchors.setAnchor('weldon', { x: left + 80, y: top + 20, behind: false });
    if (framed) anchors.setFrame('weldon', { left, top, right: left + 160, bottom: top + 120 });
    anchors.flush();
  };
  put(x, y, framed);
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
  return { popup, at, move: (left: number, top: number) => act(() => put(left, top)), over: () => coversOf(anchors).boxes, close: unmount };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('where the popup is put', () => {
  test('beside its building, following it', () => {
    const { popup, at, move } = open(400, 300);
    expect(popup.dataset.side).toBe('right');
    expect(at()).toEqual([400 + 160 + 14 - 8, 360 - 230 - 8]);
    expect(popup.style.getPropertyValue('--tail')).toBe('230px');
    move(460, 320);
    expect(at()).toEqual([460 + 160 + 14 - 8, 380 - 230 - 8]);
  });

  test('low on the map a section opens without moving it: there it scrolls', () => {
    let resized = () => {};
    vi.stubGlobal('ResizeObserver', class {
      constructor(private readonly fn: () => void) {}
      observe(el: Element) {
        if (el.classList.contains('popup__body')) resized = this.fn;
      }
      disconnect() {}
    });
    const { popup, at } = open(400, 500);
    const before = at();
    expect(popup.style.maxHeight).toBe('');
    vi.spyOn(BOXES.popup__body, 'height', 'get').mockReturnValue(700);
    vi.spyOn(BOXES.psec__body, 'height', 'get').mockReturnValue(400);
    act(() => resized());
    expect(at()).toEqual(before);
    expect(popup.style.maxHeight).toBe(`${672 - 8 - before[1]}px`);
  });

  test('on the other side once it no longer fits', () => {
    const { popup, at, move } = open(400, 300);
    move(800, 300);
    expect(popup.dataset.side).toBe('left');
    expect(at()).toEqual([800 - 14 - 352 - 8, 360 - 230 - 8]);
  });

  test('before the scene has said how large the building is, by the point it knows; the side is still open then', () => {
    const { popup, move } = open(555, 300, false);
    expect(popup.dataset.side).toBe('right');
    move(570, 300);
    expect(popup.dataset.side).toBe('left');
  });

  test('the map knows what it lies over, for as long as it is open', () => {
    const { over, move, close } = open(400, 300);
    expect(over()).toEqual([{ left: 574, top: 130, right: 926, bottom: 130 + 412 }]);
    move(460, 320);
    expect(over()).toEqual([{ left: 634, top: 150, right: 986, bottom: 150 + 412 }]);
    close();
    expect(over()).toEqual([]);
  });

  test('on whole screen pixels whatever the scale, so its text and hairlines stay sharp and nothing shows round its edges', () => {
    for (const scale of [1.25, 1.5, 1.75]) {
      vi.stubGlobal('devicePixelRatio', scale);
      const { at, move } = open(400, 300);
      for (let i = 0; i < 8; i++) {
        move(400 + i, 300 + i);
        for (const px of at()) expect(Math.abs(px * scale - Math.round(px * scale))).toBeLessThan(0.01);
      }
    }
  });
});
