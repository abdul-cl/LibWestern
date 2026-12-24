// @vitest-environment jsdom
import '../../setup-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement, useState } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import TopBar, { PhoneTopBar } from '@/components/TopBar';

// Wed, Dec 16, 10:37 AM in Toronto. Only the clock is faked, so user events run as usual.
beforeEach(() => vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-16T15:37:00Z') }));

/** A page around the bar that keeps the picked time, as MapApp does. */
function show(Bar: typeof TopBar | typeof PhoneTopBar) {
  const picked = vi.fn();
  function Page() {
    const [at, setAt] = useState<string | null>(null);
    return createElement(
      'div',
      null,
      createElement(Bar, {
        at,
        onAt: (next: string | null) => {
          picked(next);
          setAt(next);
        },
      }),
      createElement('button', null, 'elsewhere'),
    );
  }
  render(createElement(Page));
  return { user: userEvent.setup(), picked };
}

const chip = () => screen.getByRole('button', { name: /^Show seats for/ });
const dialog = () => screen.queryByRole('dialog', { name: 'Show seats for' });
const field = () => screen.getByLabelText<HTMLInputElement>('Pick a date and time');
const pressed = () => screen.getAllByRole('button', { pressed: true }).map(b => b.textContent);

describe.each([
  ['desktop', TopBar],
  ['phone', PhoneTopBar],
] as const)('the time chip in the %s bar', (_layout, Bar) => {
  test('opens a panel on Now; a quick pick sets the time, closes it and keeps focus on the chip', async () => {
    const { user, picked } = show(Bar);
    expect(chip().textContent).toBe('Now');
    expect(dialog()).toBeNull();
    await user.click(chip());
    expect(dialog()).not.toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Now' }));
    expect(pressed()).toEqual(['Now']);

    await user.click(screen.getByRole('button', { name: 'Tomorrow 10 AM' }));
    expect(picked).toHaveBeenLastCalledWith('2026-12-17T10:00');
    expect(dialog()).toBeNull();
    expect(chip().textContent).toBe('Thu 10 AM');
    expect(chip().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(chip());

    await user.click(chip());
    expect(pressed()).toEqual(['Tomorrow 10 AM']);
  });
});

describe('the time panel', () => {
  test('Esc closes it, returns focus to the chip, and reaches nothing else', async () => {
    const { user } = show(TopBar);
    const behind = vi.fn();
    window.addEventListener('keydown', behind);
    await user.click(chip());
    await user.keyboard('{Escape}');
    window.removeEventListener('keydown', behind);
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(chip());
    expect(behind).not.toHaveBeenCalled();
  });

  test('closes when focus tabs out of it, without pulling focus back', async () => {
    const { user } = show(PhoneTopBar);
    await user.click(chip());
    for (let i = 0; i < 8 && dialog(); i++) await user.tab();
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'elsewhere' }));
  });

  test('a typed time in range applies and the panel stays open', async () => {
    const { user, picked } = show(TopBar);
    await user.click(chip());
    fireEvent.change(field(), { target: { value: '2026-12-18T15:00' } });
    expect(picked).toHaveBeenLastCalledWith('2026-12-18T15:00');
    expect(dialog()).not.toBeNull();
    expect(field().value).toBe('2026-12-18T15:00');
    expect(chip().textContent).toBe('Fri 3 PM');
  });

  test('on Now the field starts from the current time, so picking just another day is enough', async () => {
    const { user, picked } = show(TopBar);
    await user.click(chip());
    expect(field().value).toBe('2026-12-16T10:37');
    expect(picked).not.toHaveBeenCalled();
    fireEvent.change(field(), { target: { value: '2026-12-18T10:37' } });
    expect(picked).toHaveBeenLastCalledWith('2026-12-18T10:37');
  });

  test('a time out of range is explained, not applied, and the field goes back on leaving it', async () => {
    const { user, picked } = show(TopBar);
    await user.click(chip());
    fireEvent.change(field(), { target: { value: '2027-03-01T10:00' } });
    expect(picked).not.toHaveBeenCalled();
    expect(screen.getByText('Pick a time from yesterday to 30 days ahead.')).toBeTruthy();
    expect(field().getAttribute('aria-invalid')).toBe('true');
    fireEvent.blur(field());
    expect(field().value).toBe('2026-12-16T10:37');
  });

  test('a year half typed is left alone and not called wrong', async () => {
    const { user, picked } = show(TopBar);
    await user.click(chip());
    fireEvent.change(field(), { target: { value: '0002-12-18T15:00' } });
    expect(picked).not.toHaveBeenCalled();
    expect(field().value).toBe('0002-12-18T15:00');
    expect(field().getAttribute('aria-invalid')).toBe('false');
  });
});

describe('the top bar', () => {
  test('shows why live data is missing on desktop; the phone bar has no link away from the map', () => {
    render(createElement(TopBar, { at: null, onAt: () => {}, error: 'Live data is unavailable.' }));
    expect(screen.getByRole('status').textContent).toBe('Live data is unavailable.');
    expect(screen.getByRole('link', { name: 'All spots' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'LibWestern' })).toBeTruthy();
  });

  test('All spots opens at the picked time', () => {
    const { rerender } = render(createElement(TopBar, { at: null, onAt: () => {} }));
    const href = () => screen.getByRole('link', { name: 'All spots' }).getAttribute('href');
    expect(href()).toBe('/spots');
    rerender(createElement(TopBar, { at: '2026-12-18T10:00', onAt: () => {} }));
    expect(href()).toBe('/spots?at=2026-12-18T10%3A00');
  });

  test('on a phone the wordmark is plain text', () => {
    render(createElement(PhoneTopBar, { at: null, onAt: () => {} }));
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('LibWestern')).toBeTruthy();
  });
});
