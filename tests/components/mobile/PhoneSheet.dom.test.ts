// @vitest-environment jsdom
import '../../setup-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createElement, createRef, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import PhoneSheet, { type PhoneSheetHandle } from '@/components/mobile/PhoneSheet';
import { SHEET_BESIDE_QUERY } from '@/lib/mobile/layout';

// The sheet with just enough layout: where the card is follows from how far the sheet has been scrolled.

/** How tall the screen is, under the top bar. */
let stage = 0;
/** How tall the header is; each test sets it for what the sheet shows. */
let header = 0;
let resized: (() => void)[] = [];
/** Where a smooth scroll is going, until it arrives. */
let gliding: { el: Element; top: number } | null = null;

const sheet = () => document.querySelector<HTMLElement>('.psheet')!;
const body = () => document.querySelector<HTMLElement>('.psheet__body')!;
/** How much of the sheet is on the screen. */
const visible = () => stage - (parseFloat(document.querySelector<HTMLElement>('.psheet__spacer')!.style.height) - sheet().scrollTop);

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
  stage = 760;
  header = 137;
  resized = [];
  gliding = null;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      watched = new Set<Element>();
      constructor(tell: (entries: { target: Element }[]) => void) {
        resized.push(() => {
          if (this.watched.size > 0) tell([...this.watched].map(target => ({ target })));
        });
      }
      observe(el: Element) {
        this.watched.add(el);
      }
      disconnect() {
        this.watched.clear();
      }
    },
  );
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function (this: Element) {
    return this.matches('.psheet__body') ? stage - header : stage;
  });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const card = stage - visible();
    if (this.matches('.psheet__card')) return new DOMRect(0, card, 375, stage);
    if (this.matches('.psheet__header')) return new DOMRect(0, card, 375, header);
    if (this.matches('.psheet__body')) return new DOMRect(0, card + header, 375, stage - header);
    // What the sheet shows says where it lies down the page: data-at="<top> <height>".
    const [top, height] = (this.getAttribute('data-at') ?? '0 0').split(' ').map(Number);
    return new DOMRect(0, card + header - body().scrollTop + top, 375, height);
  });
  Element.prototype.getAnimations = () => [];
  Element.prototype.scrollBy = function (this: Element, by?: ScrollToOptions | number) {
    this.scrollTop += (by as ScrollToOptions).top ?? 0;
  };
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
    const panel = createElement('div', { key: 'panel', className: 'drop' }, 'a panel');
    const heading = [createElement('button', { key: 'back' }, 'Back'), createElement('h2', { key: 'title' }, v ?? 'Study spots'), panel];
    const props = { ref, view: v, header: heading, children };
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

describe('turning the phone and back', () => {
  test('leaves the sheet at its stop, also when it is scrolled before it is laid out again', () => {
    let sideways = false;
    vi.spyOn(window, 'matchMedia').mockImplementation(query => ({ matches: sideways && query === SHEET_BESIDE_QUERY }) as MediaQueryList);
    open();
    expect(visible()).toBe(418);
    sideways = true;
    stage = 323;
    scrolledTo(sheet(), 0); // beside the map it has nothing to scroll
    layOut();
    sideways = false;
    stage = 760;
    layOut();
    expect(visible()).toBe(418);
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

describe('the header, lowered', () => {
  test('raises the sheet to half when tapped, except on its buttons and the panels they open', () => {
    const { handle } = open();
    const back = () => screen.getByRole('button', { name: 'Back' });
    fireEvent.click(document.querySelector('.psheet__header')!);
    expect(gliding).toBeNull(); // at half a tap on it does nothing
    act(() => handle().snapTo('peek', { instant: true }));
    fireEvent.click(back());
    fireEvent.click(screen.getByText('a panel'));
    expect(gliding).toBeNull();
    fireEvent.click(screen.getByText('Study spots'));
    arrive();
    expect(visible()).toBe(418);
  });
});

describe('what the reader opens or tabs to is brought into sight', () => {
  /** A section: its button and, right under it, what that opens. */
  const section = (top: number) =>
    createElement(
      'section',
      null,
      createElement('button', { 'data-at': `${top} 44`, 'aria-expanded': false, 'aria-controls': 'rooms' }, 'Study rooms'),
      createElement('div', { id: 'rooms', 'data-at': `${top + 44} 0` }),
    );
  /** The open section grows to `height`. */
  const growTo = (height: number) => {
    const rooms = document.getElementById('rooms')!;
    rooms.setAttribute('data-at', `${rooms.getAttribute('data-at')!.split(' ')[0]} ${height}`);
    layOut();
  };
  const button = () => screen.getByRole('button', { name: 'Study rooms' });

  test('a section that still fits at half leaves the sheet there', () => {
    const { show } = open();
    show('weldon', section(100));
    fireEvent.click(button());
    growTo(137); // 100 + 44 + 137 + the header's 137 is all there is at half
    expect(gliding).toBeNull();
    expect(sheet().dataset.sheet).toBe('half');
  });

  test('one that does not raises it to full and, if that is not enough, scrolls the page', () => {
    const { show } = open();
    show('weldon', section(200));
    fireEvent.click(button());
    growTo(300);
    expect(sheet().dataset.sheet).toBe('full');
    expect(body().scrollTop).toBe(0);
    arrive();
    expect(visible()).toBe(760);
    growTo(500); // the rooms have come
    expect(body().scrollTop).toBe(200 + 44 + 500 - (760 - 137));
    growTo(900);
    expect(body().scrollTop).toBe(200); // the button stays in sight
  });

  test('not once the reader has moved on', () => {
    const { show } = open();
    show('weldon', section(200));
    fireEvent.click(button());
    fireEvent.pointerDown(document.body);
    growTo(300);
    expect(sheet().dataset.sheet).toBe('half');
  });

  test('focus from the keyboard, at once', () => {
    const { handle, show } = open();
    show('weldon', section(900));
    const visibly = vi.spyOn(Element.prototype, 'matches');
    const byKeyboard = (yes: boolean) =>
      visibly.mockImplementation(function (this: Element, s: string) {
        return s === ':focus-visible' ? yes : this.webkitMatchesSelector(s);
      });
    byKeyboard(false); // a tap, or script after one
    act(() => button().focus());
    expect(sheet().dataset.sheet).toBe('half');
    act(() => button().blur());
    byKeyboard(true);
    act(() => button().focus());
    expect(gliding).toBeNull();
    expect(visible()).toBe(760);
    expect(body().scrollTop).toBe(900 + 44 - (760 - 137));

    // At the peek, half is enough for what is near the top.
    act(() => button().blur());
    act(() => handle().snapTo('peek', { instant: true }));
    show('taylor', section(20));
    act(() => button().focus());
    expect(visible()).toBe(418);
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
