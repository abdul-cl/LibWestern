// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { FOLLOW_MS, watchUnfolding } from '@/lib/mobile/unfold';

let watched: Element | null = null;
let grow = () => {};
const show = vi.fn();
let stop = () => {};
const get = (id: string) => document.getElementById(id)!;

beforeEach(() => {
  vi.useFakeTimers();
  watched = null;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(tell: (entries: { target: Element }[]) => void) {
        grow = () => {
          if (watched) tell([{ target: watched }]);
        };
      }
      observe(el: Element) {
        watched = el;
      }
      disconnect() {
        watched = null;
      }
    },
  );
  document.body.innerHTML = `
    <div id="root">
      <button id="rooms" aria-expanded="false" aria-controls="rooms-list"><span id="word">Study rooms</span></button><div id="rooms-list"></div>
      <button id="floors" aria-expanded="true" aria-controls="floors-list"></button><div id="floors-list"></div>
      <button id="row"></button>
    </div>
    <button id="outside" aria-expanded="false" aria-controls="rooms-list"></button>`;
  stop = watchUnfolding(get('root'), show);
});
afterEach(() => {
  stop();
  show.mockReset();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('watchUnfolding', () => {
  test('follows what a button opens, as it grows', () => {
    get('word').click();
    expect(watched).toBe(get('rooms-list'));
    grow();
    grow();
    expect(show.mock.calls).toEqual([
      [get('rooms'), get('rooms-list')],
      [get('rooms'), get('rooms-list')],
    ]);
  });

  test('but not what one closes, other buttons, or a button elsewhere', () => {
    for (const id of ['floors', 'row', 'outside']) {
      get(id).click();
      expect(watched).toBeNull();
    }
  });

  test('until the reader does something else', () => {
    for (const type of ['pointerdown', 'wheel', 'keydown']) {
      get('rooms').click();
      expect(watched).not.toBeNull();
      get('outside').dispatchEvent(new Event(type, { bubbles: true }));
      expect(watched).toBeNull();
    }
  });

  test('or its contents should all have come', () => {
    get('rooms').click();
    vi.advanceTimersByTime(FOLLOW_MS - 1);
    expect(watched).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(watched).toBeNull();
  });

  test('stops with its undo', () => {
    get('rooms').click();
    stop();
    expect(watched).toBeNull();
    get('rooms').click();
    expect(watched).toBeNull();
  });
});
