// @vitest-environment jsdom
import { estimate, spotView } from '../../setup-dom';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import type { Recommendation } from '@/lib/recommend';
import { openApp, sceneHome } from '../mobile/appHarness';

vi.mock('@/components/map/CampusCanvas', async () => ({ default: (await import('../mobile/appHarness')).Scene }));
vi.mock('@/lib/map/useCampus', () => ({ useCampus: () => ({ campus: {}, error: null }) }));

const rec = (buildingId: string, name: string): Recommendation => ({ spotId: `${buildingId}-main`, name, buildingId, score: 1, walkMinutes: 4, reasons: ['quiet', 'open late'] });
const SPOTS = [
  spotView({ id: 'weldon', name: 'D.B. Weldon Library', shortName: 'Weldon' }, 10, {
    alternatives: [rec('taylor', 'Taylor main floor'), rec('nowhere', 'Off the map lounge')],
  }),
  spotView({ id: 'taylor', name: 'Allyn & Betty Taylor Library', shortName: 'Taylor' }, 80),
];

const popup = () => screen.queryByRole('dialog', { name: /Library/ });
const title = () => screen.queryByRole('heading', { level: 2, name: /Library/ });
const opener = () => screen.getByRole('button', { name: 'map weldon' });

async function start() {
  const user = userEvent.setup();
  openApp(SPOTS);
  await screen.findByRole('button', { name: 'map weldon' });
  return user;
}

async function openByKeyboard() {
  const user = await start();
  opener().focus();
  await user.keyboard('{Enter}');
  return user;
}

describe('the line under the time chip', () => {
  const note = () => screen.getAllByRole('status').map(el => el.textContent).join('');

  test('says so when everything is closed, and nothing while something is open', async () => {
    const { unmount } = openApp(SPOTS);
    await screen.findByRole('button', { name: 'map weldon' });
    expect(note()).toBe('');
    unmount();
    openApp(SPOTS.map(s => ({ ...s, estimate: estimate(null) })));
    await screen.findByRole('button', { name: 'map weldon' });
    expect(note()).toBe('Nothing looks open at this time. Pick another time to see seat chances.');
  });
});

describe('the desktop popup', () => {
  test('opened from the keyboard, focus moves to its title; Esc closes it and gives focus back', async () => {
    const user = await openByKeyboard();
    await waitFor(() => expect(document.activeElement).toBe(title()));
    await user.keyboard('{Escape}');
    expect(popup()).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(opener()));
  });

  test('the wordmark closes it and sends the map back to the opening view', async () => {
    const user = await openByKeyboard();
    sceneHome.mockClear();
    await user.click(screen.getByRole('button', { name: 'LibWestern, back to the whole campus' }));
    expect(popup()).toBeNull();
    expect(sceneHome).toHaveBeenCalledTimes(1);
  });

  test('its Close button closes it', async () => {
    const user = await openByKeyboard();
    await user.click(within(popup()!).getByRole('button', { name: 'Close' }));
    expect(popup()).toBeNull();
  });

  test('Esc in the time panel leaves the popup open', async () => {
    const user = await openByKeyboard();
    await user.click(screen.getByRole('button', { name: /^Show seats for/ }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Show seats for' })).toBeNull();
    expect(popup()).not.toBeNull();
  });

  test('Try instead opens the picked building in its place, with focus on the new title', async () => {
    const user = await openByKeyboard();
    await user.click(within(popup()!).getByRole('button', { name: 'Try instead' }));
    // A place with no building on the map is listed, but cannot be opened.
    expect(within(popup()!).getByText('Off the map lounge')).toBeTruthy();
    expect(within(popup()!).queryByRole('button', { name: /^Off the map lounge/ })).toBeNull();
    const pick = within(popup()!).getByRole('button', { name: 'Taylor main floor, 4 min walk, Quiet, open late' });
    pick.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('dialog', { name: 'Allyn & Betty Taylor Library' })).toBeTruthy();
    expect(screen.queryByRole('dialog', { name: 'D.B. Weldon Library' })).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(title()));
  });
});
