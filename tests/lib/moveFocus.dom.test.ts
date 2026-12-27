// @vitest-environment jsdom
import { fireEvent } from '@testing-library/dom';
import { afterEach, expect, test, vi } from 'vitest';
import { moveFocus } from '@/lib/moveFocus';

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

function title() {
  document.body.innerHTML = '<div id="map"></div><h2 tabindex="-1">Main floor</h2>';
  const el = document.querySelector('h2')!;
  return { el, focus: vi.spyOn(el, 'focus') };
}

test('someone at the keyboard sees where the focus went, someone with a mouse or a finger does not', () => {
  const { el, focus } = title();
  const map = document.getElementById('map')!;
  fireEvent.pointerDown(map);
  moveFocus(el);
  expect(document.activeElement).toBe(el);
  expect(focus).toHaveBeenLastCalledWith({ preventScroll: true, focusVisible: false });

  fireEvent.keyDown(el, { key: 'Enter' });
  moveFocus(el);
  expect(focus).toHaveBeenLastCalledWith({ preventScroll: true, focusVisible: true });

  fireEvent.pointerDown(map);
  moveFocus(el);
  expect(focus).toHaveBeenLastCalledWith({ preventScroll: true, focusVisible: false });
});

test('hears of a key or a press even if the page keeps them to itself', () => {
  const { el, focus } = title();
  const map = document.getElementById('map')!;
  for (const type of ['keydown', 'pointerdown']) map.addEventListener(type, e => e.stopPropagation());
  fireEvent.keyDown(map, { key: 'Enter' });
  moveFocus(el);
  expect(focus).toHaveBeenLastCalledWith({ preventScroll: true, focusVisible: true });
  fireEvent.pointerDown(map);
  moveFocus(el);
  expect(focus).toHaveBeenLastCalledWith({ preventScroll: true, focusVisible: false });
});

test('nothing to move to is fine', () => {
  expect(() => moveFocus(null)).not.toThrow();
  expect(() => moveFocus(undefined)).not.toThrow();
});
