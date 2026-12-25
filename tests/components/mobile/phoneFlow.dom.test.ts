// @vitest-environment jsdom
import { estimate, json, screenIs, spotView } from '../../setup-dom';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement, createRef, type ReactNode } from 'react';
import { beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import MapApp from '@/components/MapApp';
import PlaceBrowser, { type PlaceBrowserHandle } from '@/components/mobile/PlaceBrowser';
import { groupByBuilding } from '@/lib/map/buildings';
import { PLACE_STATE_KEY } from '@/lib/mobile/history';
import { openApp } from './appHarness';

vi.mock('@/components/map/CampusCanvas', async () => ({ default: (await import('./appHarness')).Scene }));
vi.mock('@/lib/map/useCampus', () => ({ useCampus: () => ({ campus: {}, error: null }) }));

const SPOTS = [
  spotView({ id: 'taylor', name: 'Allyn & Betty Taylor Library', shortName: 'Taylor' }, 40),
  spotView({ id: 'weldon', name: 'D.B. Weldon Library', shortName: 'Weldon' }, 82, {
    alternatives: [{ spotId: 'taylor-main', name: 'Taylor main floor', buildingId: 'taylor', score: 1, walkMinutes: 4, reasons: ['quiet'] }],
  }),
  spotView({ id: 'law', name: 'John and Dotsa Bitove Family Law Library', shortName: 'Law Library' }, null),
  spotView({ id: 'business', name: 'C.B. "Bud" Johnston Library (Business)', shortName: 'Business Library' }, 60),
];

beforeEach(() => {
  screenIs.phone = true;
  screenIs.coarse = true;
  window.history.replaceState(null, '');
});

const search = () => screen.getByRole('searchbox', { name: 'Search study spots' });
const rows = () => within(screen.getByRole('region', { name: 'Study spots' })).queryAllByRole('button', { name: /,/ });
const names = () => rows().map(r => r.getAttribute('aria-label')!.split(',')[0]);
const row = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name},`) });
const heading = (name: string | RegExp) => screen.queryByRole('heading', { level: 2, name });
const back = () => screen.getByRole('button', { name: 'Back to study spots' });
const entry = () => (window.history.state as Record<string, unknown> | null)?.[PLACE_STATE_KEY] ?? null;
const focused = (el: () => Element | null) => waitFor(() => expect(document.activeElement).toBe(el()));
/** The browser's own Back or Forward, waited for. */
async function traverse(way: 'back' | 'forward') {
  await act(async () => {
    const landed = new Promise(resolve => window.addEventListener('popstate', resolve, { once: true }));
    window.history[way]();
    await landed;
  });
}

async function start() {
  const user = userEvent.setup();
  openApp(SPOTS);
  await screen.findByRole('button', { name: /^Weldon,/ });
  return user;
}

describe('the phone list', () => {
  test('ranks by chance, closed places last', async () => {
    await start();
    expect(names()).toEqual(['Weldon', 'Business Library', 'Taylor', 'Law Library']);
  });

  test('with everything closed, its subtitle says so', async () => {
    openApp([SPOTS.find(s => s.building.id === 'law')!]);
    await screen.findByRole('button', { name: /^Law Library,/ });
    expect(screen.getByText('Nothing looks open right now')).toBeTruthy();
  });

  test('search takes official names and what students call a place, and says when nothing matches', async () => {
    const user = await start();
    await user.type(search(), 'ivey');
    expect(names()).toEqual(['Business Library']);
    await user.clear(search());
    await user.type(search(), 'betty');
    expect(names()).toEqual(['Taylor']);
    await user.clear(search());
    await user.type(search(), 'zzz');
    expect(names()).toEqual([]);
    expect(screen.getByText(/Try a building name, like Weldon/)).toBeTruthy();
    await user.keyboard('{Escape}');
    expect((search() as HTMLInputElement).value).toBe('');
    expect(names()).toHaveLength(4);
  });

  test('the search can be cleared with one tap, which leaves the keyboard as it is', async () => {
    const user = await start();
    const clear = () => screen.getByRole('button', { name: 'Clear search' });
    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull();
    await user.type(search(), 'zzz');
    await user.click(clear()); // still typing
    expect(names()).toHaveLength(4);
    expect(document.activeElement).toBe(search());

    await user.type(search(), 'betty{Enter}'); // looking at what it found
    await user.click(clear());
    expect(names()).toHaveLength(4);
    expect(document.activeElement).not.toBe(search());

    await user.type(search(), 'zzz');
    await user.tab();
    expect(document.activeElement).toBe(clear());
    await user.keyboard('{Enter}'); // the button goes; focus must not go with it
    expect(document.activeElement).toBe(search());
  });

  test('what a search finds is shown from its start, on a raised sheet', async () => {
    // Just enough layout for the sheet to have stops, and to be moved between them.
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(760);
    vi.spyOn(Element.prototype, 'scrollTo').mockImplementation(function (this: Element, to?: ScrollToOptions | number) {
      this.scrollTop = (to as ScrollToOptions).top ?? 0;
    });
    onTestFinished(() => void vi.restoreAllMocks());
    const user = await start();
    const sheet = document.querySelector<HTMLElement>('.psheet')!;
    const page = document.querySelector<HTMLElement>('.psheet__body')!;
    await user.click(search());
    expect(sheet.dataset.sheet).toBe('full');
    page.scrollTop = 300;
    await user.keyboard('l');
    expect(page.scrollTop).toBe(0);

    sheet.scrollTop = 418; // lowered by hand, with the keyboard still up
    sheet.dispatchEvent(new Event('scroll'));
    await waitFor(() => expect(sheet.dataset.sheet).toBe('half'));
    await user.keyboard('a');
    expect(sheet.dataset.sheet).toBe('full');
  });

  test('without data it says that it keeps trying, and not that there is none yet', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(json({}, 500))));
    render(createElement(MapApp));
    await screen.findByText("Couldn't load seat estimates");
    expect(screen.getByText('Trying again every minute')).toBeTruthy();
    expect(screen.queryByText('No seat estimates yet')).toBeNull();
  });

  test('while another day loads, the rows keep the day they are for; All spots opens at the new one', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-17T15:00:00Z') }); // 10 AM in Toronto
    const user = await start();
    const tonight = [{ ...SPOTS[1], estimate: { ...estimate(82), closesAt: '2026-12-18T04:00:00Z' } }];
    vi.stubGlobal('fetch', vi.fn((url: string) => (url === '/api/spots' ? Promise.resolve(json({ spots: tonight })) : new Promise(() => {}))));
    act(() => void document.dispatchEvent(new Event('visibilitychange'))); // back in view: asks again
    await screen.findByRole('button', { name: 'Weldon, Open until 11 PM, 82% Lots of space' });

    await user.click(screen.getByRole('button', { name: /Now/ }));
    await user.click(screen.getByRole('button', { name: /^Tomorrow/ }));
    expect(screen.getByText('Seat chances for Fri, Dec 18 at 10 AM')).toBeTruthy();
    expect(row('Weldon').getAttribute('aria-label')).toBe('Weldon, Open until 11 PM, 82% Lots of space');
    expect(screen.getByRole('link', { name: 'All spots' }).getAttribute('href')).toBe('/spots?at=2026-12-18T10%3A00');
  });

  test('its handle focuses a row that is showing, says so when one is not, and can focus the title', () => {
    const ref = createRef<PlaceBrowserHandle>();
    const props = {
      ref,
      summaries: groupByBuilding(SPOTS),
      viewsAt: null,
      at: null,
      loading: false,
      error: null,
      onPick: () => {},
      onSearchStart: () => {},
      onSearch: () => {},
      children: ({ header, body }: { header: ReactNode; body: ReactNode }) => createElement('div', null, header, body),
    };
    render(createElement(PlaceBrowser, props));
    expect(ref.current!.focusRow('taylor')).toBe(true);
    expect(document.activeElement).toBe(row('Taylor'));
    expect(ref.current!.focusRow('nowhere')).toBe(false);
    ref.current!.focusTitle();
    expect(document.activeElement).toBe(heading('Study spots'));
  });
});

describe('an open place on a phone', () => {
  test('focus goes to its full name, and Back returns it to the row, search kept', async () => {
    const user = await start();
    await user.type(search(), 'taylor');
    await user.click(row('Taylor'));
    await focused(() => heading('Allyn & Betty Taylor Library'));
    expect(entry()).toBe('taylor');

    await user.click(back());
    await focused(() => row('Taylor'));
    expect((search() as HTMLInputElement).value).toBe('taylor');
    await waitFor(() => expect(entry()).toBeNull());
  });

  test('Esc closes it too', async () => {
    const user = await start();
    await user.click(row('Weldon'));
    await focused(() => heading('D.B. Weldon Library'));
    await user.keyboard('{Escape}');
    await focused(() => row('Weldon'));
    expect(heading('D.B. Weldon Library')).toBeNull();
  });

  test('Try instead switches to the picked building and focuses its name', async () => {
    const user = await start();
    await user.click(row('Weldon'));
    await user.click(screen.getByRole('button', { name: 'Try instead' }));
    await user.click(screen.getByRole('button', { name: 'Taylor main floor, 4 min walk, Quiet' }));
    await focused(() => heading('Allyn & Betty Taylor Library'));
    expect(entry()).toBe('taylor');
  });

  test('opened from the map while search hides its row, closing it focuses the list title', async () => {
    const user = await start();
    await user.type(search(), 'taylor');
    await user.click(screen.getByRole('button', { name: 'map weldon' }));
    await focused(() => heading('D.B. Weldon Library'));
    await user.click(back());
    await focused(() => heading('Study spots'));
  });
});

describe('the browser history on a phone', () => {
  test('an open place is one entry: switching replaces it, Back closes it and Forward opens it again', async () => {
    const user = await start();
    const push = vi.spyOn(window.history, 'pushState');
    await user.click(row('Weldon'));
    await user.click(screen.getByRole('button', { name: 'map taylor' }));
    expect(push).toHaveBeenCalledTimes(1);
    expect(entry()).toBe('taylor');

    await traverse('back');
    await waitFor(() => expect(heading('Study spots')).not.toBeNull());
    expect(entry()).toBeNull();

    await traverse('forward');
    await waitFor(() => expect(heading('Allyn & Betty Taylor Library')).not.toBeNull());
    expect(entry()).toBe('taylor');
    push.mockRestore();
  });

  test('a place picked before the Back of a close has landed stays open, with an entry of its own', async () => {
    const user = await start();
    await user.click(row('Weldon'));
    const goBack = vi.spyOn(window.history, 'back');
    // Both in one task: the traversal cannot land between them.
    act(() => back().click());
    act(() => screen.getByRole('button', { name: 'map taylor' }).click());
    expect(goBack).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(entry()).toBe('taylor'));
    expect(heading('Allyn & Betty Taylor Library')).not.toBeNull();
    goBack.mockRestore();
  });

  test('after a reload on a place entry the list shows and the entry no longer names a place', async () => {
    window.history.replaceState({ [PLACE_STATE_KEY]: 'weldon', router: 'kept' }, '');
    await start();
    expect(heading('D.B. Weldon Library')).toBeNull();
    expect(window.history.state).toEqual({ router: 'kept' });
  });
});
