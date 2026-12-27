// @vitest-environment jsdom
import '../setup-dom';
import { renderHook } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { useUnfolding } from '@/lib/useUnfolding';

/** How far a box 300 px tall, whose first 60 px stay covered, scrolls once what a button 200 px down it opens is `height` px tall. */
function open(height: number): number {
  let grow = () => {};
  vi.stubGlobal('ResizeObserver', class {
    constructor(tell: (entries: { target: Element }[]) => void) {
      grow = () => tell([{ target: document.getElementById('more')! }]);
    }
    observe() {}
    disconnect() {}
  });
  document.body.innerHTML = '<div id="box" style="scroll-padding-top: 60px"><button aria-expanded="false" aria-controls="more"></button><div id="more"></div></div>';
  const box = document.getElementById('box')!;
  const button = box.querySelector('button')!;
  renderHook(() => useUnfolding({ current: box }));
  vi.spyOn(box, 'clientHeight', 'get').mockReturnValue(300);
  vi.spyOn(box, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 100, 350, 300));
  vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 300, 350, 40));
  vi.spyOn(document.getElementById('more')!, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 340, 350, height));
  button.click();
  grow();
  return box.scrollTop;
}

test('what fits is not moved', () => expect(open(60)).toBe(0));
test('what sticks out below is brought up by that much', () => expect(open(100)).toBe(40));
test('but its button never goes out of sight, not even under what covers the top', () => expect(open(900)).toBe(140));
