// @vitest-environment jsdom
import { estimate, screenIs, spotView } from '../../setup-dom';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { SpotView } from '@/lib/service';
import { openApp } from '../mobile/appHarness';

vi.mock('@/components/map/CampusCanvas', async () => ({ default: (await import('../mobile/appHarness')).Scene }));
vi.mock('@/lib/map/useCampus', () => ({ useCampus: () => ({ campus: {}, error: null }) }));

const NOW = '2027-01-20T18:10:00Z'; // Wed 1:10 PM in Toronto
const WELDON = { id: 'weldon', name: 'D.B. Weldon Library', shortName: 'Weldon' };
const on = (floor: string, level: number, percent: number | null): SpotView => spotView(WELDON, percent, { spot: { id: `weldon-${floor}`, name: `Weldon ${floor}`, floor, level } });
/** Two of the rooms on Weldon's second floor. */
const room = (eid: number, name: string) => spotView(WELDON, 100, { spot: { id: `room-${eid}`, name, floor: '2nd', kind: 'bookable-room', seats: 6, libcal: { lid: 1349, eid } } });
const SPOTS = [
  on('Main', 1, 82),
  on('2nd', 2, 40),
  room(9358, 'Weldon Study Room 240'),
  room(9360, 'Weldon Study Room 241'),
  spotView({ id: 'law', name: 'John and Dotsa Bitove Family Law Library', shortName: 'Law Library' }, 60),
];
const live = (eid: number, start: string, end: string) => ({
  eid, lid: 1349, name: `Room ${eid}`, capacity: 6, freeNow: false, freeUntil: null, nextFreeAt: null, bookUrl: `https://western.libcal.com/space/${eid}`,
  freeBlocks: [{ start: `2027-01-20T${start}:00Z`, end: `2027-01-20T${end}:00Z` }],
});
const ROOMS = { liveAvailable: true, rooms: [live(9358, '20:00', '22:00'), live(9360, '18:00', '20:30')] };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(NOW) });
  window.history.replaceState(null, '');
});

const heading = (name: string) => screen.queryByRole('heading', { level: 2, name });
const popup = () => screen.queryByRole('dialog', { name: WELDON.name });
const shows = () => screen.getByTestId('scene').dataset.shows;
const focused = (el: () => Element | null) => waitFor(() => expect(document.activeElement).toBe(el()));
const floorRow = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name} floor, \\d+% `) });
const lines = () => within(screen.getByRole('button', { name: 'Where to look' }).closest<HTMLElement>('.psec')!).getAllByRole('button', { pressed: undefined }).filter(b => b.className === 'fline__pick');

async function start(rooms: unknown = ROOMS) {
  const user = userEvent.setup();
  openApp(SPOTS, rooms);
  await screen.findByRole('button', { name: 'map weldon' });
  return user;
}

describe('a floor on the desktop', () => {
  test('opens from the list in the popup, which makes way for it; Esc goes back there, and only then closes the popup', async () => {
    const user = await start();
    await user.click(screen.getByRole('button', { name: 'map weldon' }));
    floorRow('Main').focus();
    await user.keyboard('{Enter}');
    await focused(() => heading('Main floor'));
    await waitFor(() => expect(shows()).toBe('weldon/Main'));
    expect(screen.getByText('The chance of a free seat within a few steps')).toBeTruthy();
    expect(document.querySelector('.popup')!.className).toContain('is-waiting');

    await user.keyboard('{Escape}');
    expect(heading('Main floor')).toBeNull();
    expect(shows()).toBeUndefined();
    await waitFor(() => expect(document.querySelector('.popup')!.className).not.toContain('is-waiting'));
    await focused(() => floorRow('Main'));
    await user.keyboard('{Escape}');
    expect(popup()).toBeNull();
  });

  test('opens from the building itself, and a click beside it goes back to the building', async () => {
    const user = await start();
    await user.click(screen.getByRole('button', { name: 'map weldon' }));
    await user.click(screen.getByRole('button', { name: 'map weldon 2nd' }));
    await waitFor(() => expect(shows()).toBe('weldon/2nd'));
    expect(heading('2nd floor')).not.toBeNull();
    await user.click(screen.getByRole('button', { name: 'map around the floor' }));
    expect(heading('2nd floor')).toBeNull();
    await waitFor(() => expect(document.querySelector('.popup')!.className).not.toContain('is-waiting'));
  });

  test('goes from floor to floor, and closes with its building', async () => {
    const user = await start();
    await user.click(screen.getByRole('button', { name: 'map weldon 2nd' }));
    const floors = within(await screen.findByRole('group', { name: 'Floors of Weldon' }));
    expect(floors.getAllByRole('button').map(b => [b.textContent, b.getAttribute('aria-current')])).toEqual([['Main', null], ['2nd', 'true']]);
    await user.click(floors.getByRole('button', { name: 'Main' }));
    await waitFor(() => expect(shows()).toBe('weldon/Main'));
    expect(heading('Main floor')).not.toBeNull();
    await user.click(screen.getByRole('button', { name: 'map law' }));
    expect(shows()).toBeUndefined();
    expect(heading('Main floor')).toBeNull();
  });

  test('what was pointed at in one building is not lit up in the next', async () => {
    const user = await start();
    await user.click(screen.getByRole('button', { name: 'map weldon' }));
    await user.hover(floorRow('2nd'));
    const lit = () => document.querySelectorAll('.popup [data-lit]').length;
    expect(lit()).toBe(1);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(popup()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'map weldon' }));
    await waitFor(() => expect(popup()).not.toBeNull());
    expect(lit()).toBe(0);
  });

  test('its list picks places on the plan, one at a time; Esc lets go of the place before it leaves the floor', async () => {
    const user = await start();
    await user.click(screen.getByRole('button', { name: 'map weldon Main' }));
    await screen.findByRole('button', { name: 'Where to look' });
    const [first, second] = lines();
    await user.click(first);
    expect(first.getAttribute('aria-pressed')).toBe('true');
    await user.click(second);
    expect([first, second].map(b => b.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
    await user.keyboard('{Escape}');
    expect(second.getAttribute('aria-pressed')).toBe('false');
    expect(heading('Main floor')).not.toBeNull();
    await user.keyboard('{Escape}');
    expect(heading('Main floor')).toBeNull();
  });

  test('says which of its study rooms are free, soonest gone last, each with its booking page', async () => {
    const user = await start();
    await user.click(screen.getByRole('button', { name: 'map weldon 2nd' }));
    await screen.findByText('Free until 3:30 PM, 6 seats');
    const list = within(screen.getByRole('button', { name: /^Study rooms/ }).closest<HTMLElement>('.psec')!);
    expect(list.getAllByRole('listitem').map(li => li.textContent)).toEqual(['Study Room 241Free until 3:30 PM, 6 seatsBook now', 'Study Room 240Booked until 3 PM, 6 seatsBook now']);
    const links = list.getAllByRole('link', { name: /^Book now, Study Room/ });
    expect(links.map(a => [a.getAttribute('href'), a.getAttribute('target')])).toEqual([['https://western.libcal.com/space/9360', '_blank'], ['https://western.libcal.com/space/9358', '_blank']]);
  });

  test('without live times the rooms are still listed, with nothing said about them and nothing to press', async () => {
    vi.setSystemTime('2027-01-21T18:10:00Z'); // the page keeps the answers for the day before
    const user = await start({ liveAvailable: false, rooms: [] });
    await user.click(screen.getByRole('button', { name: 'map weldon 2nd' }));
    await screen.findByText("Live room times aren't available right now.");
    expect(screen.getAllByText('6 seats')).toHaveLength(2);
    expect(screen.queryByRole('link', { name: /^Book now/ })).toBeNull();
  });
});

describe('a floor on a phone', () => {
  beforeEach(() => {
    screenIs.phone = true;
    screenIs.coarse = true;
  });
  const open = async () => {
    const user = await start();
    await user.click(screen.getByRole('button', { name: /^Weldon,/ }));
    await user.click(floorRow('2nd'));
    await focused(() => heading('2nd floor'));
    return user;
  };

  test('takes the place\'s part of the sheet, and its Back button returns to the place, at the line it was opened from', async () => {
    const user = await open();
    await waitFor(() => expect(shows()).toBe('weldon/2nd'));
    expect(heading(WELDON.name)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Back to Weldon' }));
    expect(heading(WELDON.name)).not.toBeNull();
    expect(shows()).toBeUndefined();
    await focused(() => floorRow('2nd'));
  });

  test('the device\'s own Back leaves the floor, not the place', async () => {
    const watchers: { onclose: (() => void) | null }[] = [];
    vi.stubGlobal('CloseWatcher', class {
      onclose: (() => void) | null = null;
      constructor() {
        watchers.push(this);
      }
      destroy() {
        watchers.splice(watchers.indexOf(this), 1);
      }
    });
    await open();
    expect(watchers).toHaveLength(1);
    act(() => watchers[0].onclose?.());
    expect(heading('2nd floor')).toBeNull();
    expect(heading(WELDON.name)).not.toBeNull();
    expect(watchers).toHaveLength(0);
  });

  test('with the time panel open, Back and Esc close that and nothing else', async () => {
    const watchers: { onclose: (() => void) | null }[] = [];
    vi.stubGlobal('CloseWatcher', class {
      onclose: (() => void) | null = null;
      constructor() {
        watchers.push(this);
      }
      destroy() {
        watchers.splice(watchers.indexOf(this), 1);
      }
    });
    const user = await open();
    const chip = screen.getByRole('button', { name: /^Show seats for/ });
    await user.click(chip);
    expect(watchers).toHaveLength(2);
    act(() => watchers[1].onclose?.());
    expect(chip.getAttribute('aria-expanded')).toBe('false');
    expect(heading('2nd floor')).not.toBeNull();
    await user.click(chip);
    expect(fireEvent.keyDown(document.activeElement!, { key: 'Escape' })).toBe(false); // or the browser would call the floor's watcher as well
    expect(chip.getAttribute('aria-expanded')).toBe('false');
    expect(heading('2nd floor')).not.toBeNull();
    expect(watchers).toHaveLength(1);
  });

  test('leaving the place leaves the floor', async () => {
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'map law' }));
    expect(heading('2nd floor')).toBeNull();
    expect(shows()).toBeUndefined();
  });
});

describe('a closed floor', () => {
  test('has no colours to explain, but offers a time when it has', async () => {
    const user = userEvent.setup();
    const closed = { ...estimate(null), opensAt: '2027-01-21T13:00:00Z' };
    openApp(SPOTS.map(s => ({ ...s, estimate: closed })));
    await user.click(await screen.findByRole('button', { name: 'map weldon Main' }));
    await screen.findByText(/^It is closed at this time/);
    expect(screen.queryByText('The chance of a free seat within a few steps')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'See Thursday at 11 AM' }));
    await waitFor(() => expect(vi.mocked(fetch).mock.calls.map(([url]) => String(url))).toContain('/api/spots?at=2027-01-21T11%3A00'));
  });
});
