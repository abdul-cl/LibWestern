// @vitest-environment jsdom
import '../../setup-dom';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { LEAVE_MS, useLeaveToClose } from '@/components/popup/useLeaveToClose';
import { createAnchorStore } from '@/lib/map/anchors';

/** Weldon at 400-560 x 300-420 on a map that starts 50 px down the page, with its popup beside it on the right. */
const BUILDING = { left: 400, top: 300, right: 560, bottom: 420 };
const CARD = { left: 574, top: 180, right: 926, bottom: 600 };
const ON_BUILDING: Spot = [480, 410];
const ON_CARD: Spot = [700, 400];
const OFF: Spot = [200, 700];
const CLOSED = LEAVE_MS.wait + LEAVE_MS.fade;

type Spot = [x: number, y: number];

function open({ shown = true, pointed = false } = {}) {
  const stage = document.createElement('div');
  const layer = document.createElement('div');
  const popup = document.createElement('div');
  const button = document.createElement('button');
  popup.append(button);
  layer.append(popup);
  // Its label, a little wider than Weldon is here: 380-580.
  const label = document.createElement('div');
  label.innerHTML = '<button data-building="weldon"><span class="spot-marker__plate"></span></button>';
  vi.spyOn(label.querySelector('span')!, 'offsetWidth', 'get').mockReturnValue(200);
  stage.append(layer, label);
  document.body.append(stage);
  const card = { ...CARD };
  vi.spyOn(layer, 'offsetParent', 'get').mockReturnValue(stage);
  vi.spyOn(stage, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 50 } as DOMRect);
  vi.spyOn(popup, 'getBoundingClientRect').mockImplementation(() => card as DOMRect);
  const anchors = createAnchorStore();
  anchors.setAnchor('weldon', { x: 480, y: 290, behind: false });
  anchors.setFrame('weldon', BUILDING);
  const onClose = vi.fn();
  const { rerender, unmount } = renderHook(props => useLeaveToClose({ layerRef: { current: layer }, popupRef: { current: popup } }, anchors, 'weldon', { shown: props.shown, pointed }, onClose), {
    initialProps: { shown },
  });
  const move = ([clientX, clientY]: Spot, init: PointerEventInit = {}) => window.dispatchEvent(new PointerEvent('pointermove', { clientX, clientY, pointerType: 'mouse', ...init }));
  const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
  return { anchors, card, popup, button, onClose, move, wait, rerender, unmount };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('a popup the pointer leaves', () => {
  test('fades and closes, from the building or from the popup itself', () => {
    for (const from of [ON_BUILDING, ON_CARD]) {
      const { popup, onClose, move, wait, unmount } = open();
      move(from);
      move(OFF);
      wait(LEAVE_MS.wait - 1);
      expect(popup.dataset.leaving).toBeUndefined();
      wait(1);
      expect(popup.dataset.leaving).toBe('on');
      expect(onClose).not.toHaveBeenCalled();
      wait(LEAVE_MS.fade);
      expect(onClose).toHaveBeenCalledTimes(1);
      unmount();
    }
  });

  test('stays while the pointer goes from one to the other, over the gap between them', () => {
    const { onClose, move, wait } = open();
    for (const x of [480, 555, 562, 567, 572, 580, 700]) {
      move([x, 400]);
      wait(CLOSED);
    }
    expect(onClose).not.toHaveBeenCalled();
  });

  test('stays when the pointer is back in time, even once it has begun to fade', () => {
    const { popup, onClose, move, wait } = open();
    for (const late of [LEAVE_MS.wait - 50, LEAVE_MS.wait + 50]) {
      move(ON_CARD);
      move(OFF);
      wait(late);
      move(ON_CARD);
      expect(popup.dataset.leaving).toBeUndefined();
      wait(5000);
    }
    expect(onClose).not.toHaveBeenCalled();
  });

  test("counts the building's label, which may be what was clicked, as the building", () => {
    const { onClose, move, wait } = open();
    move([480, 350 - 30]);
    wait(CLOSED);
    move(OFF);
    wait(CLOSED);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('also where the label is wider than the building', () => {
    const { onClose, move, wait } = open();
    move([385, 350]);
    move([375, 350]);
    wait(CLOSED);
    expect(onClose).not.toHaveBeenCalled();
    move([360, 350]);
    wait(CLOSED);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('at the first move, when it was opened with a click on the building', () => {
    const { onClose, move, wait } = open({ pointed: true });
    wait(CLOSED);
    expect(onClose).not.toHaveBeenCalled();
    move(OFF);
    wait(CLOSED);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('a popup that stays', () => {
  test('until the pointer has been on it: opened from the edge of the map, it waits for it', () => {
    const { onClose, move, wait } = open();
    move(OFF);
    move([210, 690]);
    wait(CLOSED);
    expect(onClose).not.toHaveBeenCalled();
  });

  test('when it is the popup that went, not the pointer: a section closed, or the map was moved under it', () => {
    const { anchors, card, onClose, move, wait } = open();
    move([700, 590]);
    card.bottom = 400;
    move([701, 590]);
    wait(CLOSED);
    move(ON_BUILDING);
    anchors.setFrame('weldon', { left: 400, top: 900, right: 560, bottom: 1000 });
    move([481, 410]);
    wait(CLOSED);
    expect(onClose).not.toHaveBeenCalled();
  });

  test('when the building went, though the click was on it: it glided into place, or a floor was open meanwhile', () => {
    const { onClose, move, wait, rerender } = open({ shown: false, pointed: true });
    rerender({ shown: true });
    move(OFF);
    wait(CLOSED);
    expect(onClose).not.toHaveBeenCalled();
  });

  test('while the map is so close in that the building is all round the pointer', () => {
    const { anchors, onClose, move, wait } = open();
    move(ON_BUILDING);
    anchors.setFrame('weldon', null);
    move(OFF);
    wait(CLOSED);
    expect(onClose).not.toHaveBeenCalled();
  });

  test('through a drag of the map, wherever that ends', () => {
    const { onClose, move, wait } = open();
    move(ON_BUILDING);
    move(OFF, { buttons: 1 });
    move([201, 700]);
    wait(CLOSED);
    expect(onClose).not.toHaveBeenCalled();
  });

  test('for a finger, which never hovers', () => {
    const { onClose, move, wait } = open();
    move(ON_CARD, { pointerType: 'touch' });
    move(OFF, { pointerType: 'touch' });
    wait(CLOSED);
    expect(onClose).not.toHaveBeenCalled();
  });

  test('for a reader at the keyboard, wherever the mouse lies', () => {
    const { button, onClose, move, wait } = open();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
    button.focus();
    move(ON_CARD);
    move(OFF);
    wait(CLOSED);
    expect(onClose).not.toHaveBeenCalled();
  });

  test('after a look at another window, until the pointer is on it again', () => {
    const { onClose, move, wait } = open();
    move(ON_CARD);
    move(OFF);
    window.dispatchEvent(new Event('blur'));
    move([201, 700]);
    wait(CLOSED);
    expect(onClose).not.toHaveBeenCalled();
    move(ON_CARD);
    move(OFF);
    wait(CLOSED);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('while it is out of the way for a floor, and as it comes back from there', () => {
    const { onClose, move, wait, rerender } = open();
    move(ON_CARD);
    rerender({ shown: false });
    move(OFF);
    wait(CLOSED);
    rerender({ shown: true });
    move([201, 700]);
    wait(CLOSED);
    expect(onClose).not.toHaveBeenCalled();
  });
});
