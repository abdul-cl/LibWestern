// @vitest-environment jsdom
import '../../setup-dom';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import EdgePointers from '@/components/map/EdgePointers';
import SpotMarker from '@/components/map/SpotMarker';
import { createAnchorStore } from '@/lib/map/anchors';
import type { MarkerLabel } from '@/lib/map/markers';
import { CONTROLS_STRIP_PX } from '@/lib/mobile/layout';

// The label only asks the scene for a frame.
vi.mock('@react-three/fiber', () => ({ invalidate: () => {} }));

const weldon: MarkerLabel = { name: 'Weldon', percent: '82%', color: '#9cbf8e', chance: 82, seats: 900, locked: false, spoken: 'Weldon, 82% seat chance' };

function marker() {
  const handlers = { over: vi.fn(), out: vi.fn(), markerOver: vi.fn(), markerOut: vi.fn(), markerTap: vi.fn(), click: vi.fn() };
  const pins = { current: new Map<string, HTMLElement>() };
  const view = render(createElement(SpotMarker, { id: 'weldon', label: weldon, active: false, open: false, covered: null, handlers, pins }));
  return { handlers, pins, view, button: screen.getByRole('button', { name: 'Weldon, 82% seat chance' }) };
}

describe('a map label', () => {
  test('Enter and Space open its building, once each', async () => {
    const { handlers, button } = marker();
    const user = userEvent.setup();
    button.focus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(handlers.markerTap.mock.calls).toEqual([['weldon', 'keyboard'], ['weldon', 'keyboard']]);
  });

  test('a mouse resting on it previews, and unmounting it under the pointer ends the preview', async () => {
    const { handlers, pins, view, button } = marker();
    expect(pins.current.has('weldon')).toBe(true);
    await userEvent.setup().hover(button);
    expect(handlers.markerOver).toHaveBeenCalledWith('weldon');
    view.unmount();
    expect(handlers.markerOut).toHaveBeenCalledWith('weldon');
    expect(pins.current.has('weldon')).toBe(false);
  });

  test('a finger does not hover it', async () => {
    const { handlers, button } = marker();
    await userEvent.setup().pointer({ keys: '[TouchA>]', target: button });
    expect(handlers.markerOver).not.toHaveBeenCalled();
  });
});

describe('edge pointers', () => {
  afterEach(() => vi.restoreAllMocks());

  /** jsdom has no layout: just the sizes the seen test reads, a 390 x 740 map with the view ending at 280. */
  function sizes() {
    const layer = (el: Element) => el.classList.contains('edge-pointers');
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(390);
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function (this: Element) {
      return layer(this) ? 280 : 740;
    });
    vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(function (this: HTMLElement) {
      return this.parentElement;
    });
  }

  function show(phone: boolean) {
    sizes();
    const anchors = createAnchorStore();
    anchors.setAnchor('weldon', { x: 200, y: 2000, behind: false, onScreen: false });
    const onGo = vi.fn();
    const onOver = vi.fn();
    render(createElement(EdgePointers, { phone, anchors, labels: new Map([['weldon', weldon]]), onGo, onOver }));
    const move = (y: number) =>
      act(() => {
        anchors.setAnchor('weldon', { x: 200, y, behind: false, onScreen: false });
        anchors.flush();
      });
    const chip = () => screen.queryByRole('button', { name: 'Weldon, 82% seat chance, off screen' });
    return { anchors, onGo, onOver, move, chip };
  }

  test('on a phone, a building in the strip above the sheet is in sight; one under the sheet gets a pointer', () => {
    const { anchors, move, chip } = show(true);
    expect(chip()).not.toBeNull();
    move(280 + CONTROLS_STRIP_PX - 6);
    expect(chip()).toBeNull();
    move(280 + CONTROLS_STRIP_PX + 40);
    expect(chip()).not.toBeNull();
    expect(anchors.rim().bottom).toBe(280 + CONTROLS_STRIP_PX);
  });

  test('a pointer goes to its building from the keyboard, and lets go of hover when it hides under the mouse', async () => {
    const { onGo, onOver, move, chip } = show(false);
    const user = userEvent.setup();
    chip()!.focus();
    await user.keyboard('{Enter}');
    expect(onGo).toHaveBeenCalledWith('weldon', false);
    await user.hover(chip()!);
    expect(onOver).toHaveBeenLastCalledWith(true);
    move(300);
    expect(chip()).toBeNull();
    expect(onOver).toHaveBeenLastCalledWith(false);
  });
});
