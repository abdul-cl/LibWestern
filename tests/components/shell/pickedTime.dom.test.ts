// @vitest-environment jsdom
import { spotView } from '../../setup-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ComponentProps, createElement } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import SpotsShell from '@/components/spots/SpotsShell';
import { openApp } from '../mobile/appHarness';

vi.mock('@/components/map/CampusCanvas', async () => ({ default: (await import('../mobile/appHarness')).Scene }));
vi.mock('@/lib/map/useCampus', () => ({ useCampus: () => ({ campus: {}, error: null }) }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => '/' }));

// Wed, Dec 16, 10:37 AM in Toronto. Only the clock is faked, so user events run as usual.
beforeEach(() => vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-16T15:37:00Z') }));

const SPOTS = [spotView({ id: 'weldon', name: 'D.B. Weldon Library', shortName: 'Weldon' }, 80)];
const chip = () => screen.getByRole('button', { name: /^Show seats for/ });
const asked = () => vi.mocked(fetch).mock.calls.map(([url]) => String(url)).filter(url => url.startsWith('/api/spots'));

describe('going from the map to All spots and back', () => {
  test('a time picked on the map is still picked', async () => {
    const user = userEvent.setup();
    const map = openApp(SPOTS);
    expect(chip().textContent).toBe('Now');
    await user.click(chip());
    await user.click(screen.getByRole('button', { name: 'Tomorrow 10 AM' }));
    map.unmount();
    openApp(SPOTS);
    expect(chip().textContent).toBe('Thu 10 AM');
    expect(asked()).toEqual([`/api/spots?at=${encodeURIComponent('2026-12-17T10:00')}`]); // and never asks for now first
  });

  test('so is a time picked on All spots, and so is Now', () => {
    const allSpots = (at: string | null) => createElement(SpotsShell, { at } as ComponentProps<typeof SpotsShell>);
    const first = render(allSpots('2026-12-18T15:00'));
    first.unmount();
    const map = openApp(SPOTS);
    expect(chip().textContent).toBe('Fri 3 PM');
    map.unmount();

    const again = render(allSpots('2026-12-18T15:00'));
    again.rerender(allSpots(null)); // Now, picked there
    again.unmount();
    openApp(SPOTS);
    expect(chip().textContent).toBe('Now');
  });
});
