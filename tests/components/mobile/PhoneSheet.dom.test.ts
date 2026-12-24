// @vitest-environment jsdom
import '../../setup-dom';
import { act, render, screen } from '@testing-library/react';
import { createElement, createRef, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import PhoneSheet, { type PhoneSheetHandle } from '@/components/mobile/PhoneSheet';

// The sheet on a stage 760 px tall, with just enough layout: where the card is follows from how far the sheet has been scrolled.

const STAGE = 760;
/** How tall the header is; each test sets it for what the sheet shows. */
let header = 0;
let resized: (() => void)[] = [];
/** Where a smooth scroll is going, until it arrives. */
let gliding: { el: Element; top: number } | null = null;

const sheet = () => document.querySelector<HTMLElement>('.psheet')!;
const body = () => document.querySelector<HTMLElement>('.psheet__body')!;
/** How much of the sheet is on the screen. */
const visible = () => STAGE - (parseFloat(document.querySelector<HTMLElement>('.psheet__spacer')!.style.height) - sheet().scrollTop);

function scrolledTo(el: Element, top: number) {
  el.scrollTop = top;
  act(() => {
    el.dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(20); // the sheet looks once per frame
  });
}
/** The glide under way comes to its end. */
function arrive() {
  const at = gliding;
  gliding = null;
  if (at) scrolledTo(at.el, at.top);
}
/** The browser lays the page out again after a change of size. */
const layOut = () => act(() => resized.forEach(tell => tell()));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'clearTimeout', 'performance'] });
  header = 137;
  resized = [];
  gliding = null;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(tell: () => void) {
        resized.push(tell);
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(STAGE);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const top = this.closest('.psheet__card') ? STAGE - visible() : 0;
    const height = this.matches('.psheet__header') ? header : this.matches('.psheet__card') ? STAGE : 0;
    return new DOMRect(0, top, 375, height);
  });
  vi.spyOn(Element.prototype, 'scrollTo').mockImplementation(function (this: Element, to?: ScrollToOptions | number) {
    const { top = 0, behavior } = to as ScrollToOptions;
    if (behavior === 'smooth') gliding = { el: this, top };
    else {
      gliding = null;
      this.scrollTop = top;
    }
  });
});
afterEach(() => {
  vi.restoreAllMocks();
});

function open(view: string | null = null) {
  const ref = createRef<PhoneSheetHandle>();
  const page = (v: string | null, children: ReactNode = 'rows') => {
    const props = { ref, view: v, header: v ?? 'Study spots', children };
    return createElement(PhoneSheet, props);
  };
  const { rerender } = render(page(view));
  return { handle: () => ref.current!, show: (v: string | null, children?: ReactNode) => rerender(page(v, children)) };
}

describe('the peek', () => {
  test('shows the whole header and nothing of what follows it', () => {
    const { handle } = open();
    act(() => handle().snapTo('peek', { instant: true }));
    expect(visible()).toBe(137);
  });

  test('grows and shrinks with the header', () => {
    const { handle } = open();
    act(() => handle().snapTo('peek', { instant: true }));
    header = 162; // a warning has come
    layOut();
    expect(visible()).toBe(162);
    header = 137;
    layOut();
    expect(visible()).toBe(137);
  });

  test("a place's header is another height; at half the sheet does not move for it", () => {
    const { handle, show } = open();
    expect(visible()).toBe(418);
    header = 117;
    show('weldon');
    expect(visible()).toBe(418);
    act(() => handle().snapTo('peek', { instant: true }));
    expect(visible()).toBe(117);
  });

  test('a header that changes during a glide or a drag counts once the sheet is at rest, so neither is cut short', () => {
    const { handle, show } = open();
    act(() => handle().snapTo('full', { instant: true }));
    act(() => handle().snapTo('half'));
    header = 159;
    show('weldon');
    scrolledTo(sheet(), 500);
    expect(gliding).not.toBeNull();
    arrive();
    expect(visible()).toBe(418);

    scrolledTo(sheet(), 100); // by hand
    header = 117;
    layOut();
    expect(sheet().scrollTop).toBe(100);
    scrolledTo(sheet(), 0);
    expect(visible()).toBe(117);
  });

  test('is there from the first moment', () => {
    header = 144;
    const { handle } = open('weldon');
    expect(screen.getByRole('region', { name: 'Study spots' })).toBeTruthy();
    expect(handle().stops()).toEqual({ peek: 144, half: 418, full: 760 });
  });
});

describe('what the sheet shows can scroll at full only', () => {
  test('from the moment it sets off there, so that it can be scrolled into place on the way', () => {
    const { handle } = open();
    act(() => handle().snapTo('full'));
    expect(visible()).toBe(418);
    expect(sheet().dataset.sheet).toBe('full');
    arrive();
    expect(sheet().dataset.sheet).toBe('full');
  });

  test('taken hold of on the way, it counts as where it is again', () => {
    const { handle } = open();
    act(() => handle().snapTo('full'));
    act(() => void sheet().dispatchEvent(new Event('pointerdown')));
    expect(sheet().dataset.sheet).toBe('half');
  });

  test('lowered, the list is back at its top, and still there when it is raised again', () => {
    const { handle } = open();
    act(() => handle().snapTo('full', { instant: true }));
    body().scrollTop = 700;
    act(() => handle().snapTo('half'));
    expect(body().scrollTop).toBe(0);
    arrive();
    act(() => handle().snapTo('full', { instant: true }));
    expect(body().scrollTop).toBe(0);
  });
});

describe('opening a place and going back', () => {
  test('finds the list as it was: the same stop, scrolled as far down, at once', () => {
    const { handle, show } = open();
    act(() => handle().snapTo('full', { instant: true }));
    body().scrollTop = 700;
    const mark = handle().mark();
    act(() => handle().snapTo('half'));
    header = 117;
    show('weldon');
    arrive();
    expect(body().scrollTop).toBe(0);

    header = 137;
    show(null);
    act(() => handle().returnTo(mark));
    expect(gliding).toBeNull();
    expect(visible()).toBe(760);
    expect(sheet().dataset.sheet).toBe('full');
    expect(body().scrollTop).toBe(700);
  });

  test('also when the list was lowered to the peek', () => {
    const { handle, show } = open();
    act(() => handle().snapTo('peek', { instant: true }));
    const mark = handle().mark();
    act(() => handle().snapTo('half'));
    show('weldon');
    arrive();
    show(null);
    act(() => handle().returnTo(mark));
    expect(visible()).toBe(137);
  });
});
