// @vitest-environment jsdom
import '../../setup-dom';
import { act, render } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { coversOf } from '@/components/map/covers';
import HoverName from '@/components/map/HoverName';
import { createAnchorStore } from '@/lib/map/anchors';

afterEach(() => vi.restoreAllMocks());

/** Weldon's name, 160 x 30 on an 800 x 600 map, with the building's anchor at (x, y). */
function point(x: number, y: number) {
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(160);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(30);
  vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(function (this: HTMLElement) {
    return this.parentElement;
  });
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(800);
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(600);
  const anchors = createAnchorStore();
  const put = (ax: number, ay: number) => {
    anchors.setAnchor('weldon', { x: ax, y: ay, behind: false });
    anchors.flush();
  };
  put(x, y);
  const { container } = render(createElement(HoverName, { id: 'weldon', name: 'D.B. Weldon Library', anchors }));
  const plate = container.querySelector<HTMLElement>('.hover-name')!;
  return { plate, covers: coversOf(anchors), move: (ax: number, ay: number) => act(() => put(ax, ay)), at: () => /translate3d\((-?[\d.]+)px, (-?[\d.]+)px/.exec(plate.style.transform)!.slice(1).map(Number) };
}

describe('the name of the building under the pointer', () => {
  test('is its full name and nothing else, where its label stands', () => {
    const { plate, at, move } = point(400, 300);
    expect(plate.textContent).toBe('D.B. Weldon Library');
    expect(at()).toEqual([400 - 80, 300 - 9 - 30]);
    move(420, 310);
    expect(at()).toEqual([420 - 80, 310 - 9 - 30]);
  });

  test('is all on the map, wherever the building is', () => {
    const { at, move } = point(2, 5);
    expect(at()).toEqual([8, 8]);
    move(900, 900);
    expect(at()).toEqual([800 - 160 - 8, 600 - 30 - 8]);
  });

  test('is beside an open popup, not cut off under it', () => {
    const { at, move, covers } = point(400, 300);
    covers.put({}, { left: 430, top: 100, right: 782, bottom: 500 });
    move(401, 300);
    expect(at()).toEqual([430 - 8 - 160, 300 - 9 - 30]);
    move(401, 560);
    expect(at()).toEqual([401 - 80, 560 - 9 - 30]);
    move(790, 300); // no room on that side
    expect(at()).toEqual([800 - 160 - 8, 300 - 9 - 30]);
  });

  test('is not read out: the label itself is named', () => expect(point(400, 300).plate.getAttribute('aria-hidden')).toBe('true'));
});
