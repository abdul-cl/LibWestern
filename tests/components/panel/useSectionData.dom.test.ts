// @vitest-environment jsdom
import { estimate, json, spotView } from '../../setup-dom';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { createElement } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import TryInsteadSection from '@/components/panel/TryInsteadSection';
import { useSectionData } from '@/components/panel/useSectionData';
import { groupByBuilding } from '@/lib/map/buildings';

const MINUTE = 60_000;
const parse = (body: unknown) => body as { n: number };
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

// 30 s into a minute, so "a minute begins" is not the same as "a minute has passed".
beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-16T15:37:30Z') }));

/** Every request answers with its number, unless the server is down. */
function server() {
  const state = { down: false, calls: vi.fn() };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      state.calls(url);
      return state.down ? json({}, 500) : json({ n: state.calls.mock.calls.length });
    }),
  );
  return state;
}

describe('useSectionData', () => {
  test('asks nothing while closed, then once on opening and once as each minute begins', async () => {
    const { calls } = server();
    const { result, rerender } = renderHook(({ open }) => useSectionData('/a', parse, open), { initialProps: { open: false } });
    await pass(2 * MINUTE);
    expect(calls).not.toHaveBeenCalled();

    rerender({ open: true });
    await pass(0);
    expect(calls).toHaveBeenCalledTimes(1);
    await pass(29_000);
    expect(calls).toHaveBeenCalledTimes(1);
    await pass(1_000);
    expect(calls).toHaveBeenCalledTimes(2);
    await pass(MINUTE);
    await pass(MINUTE);
    expect(calls).toHaveBeenCalledTimes(4);
    expect(result.current).toEqual({ status: 'ready', data: { n: 4 } });

    rerender({ open: false });
    await pass(3 * MINUTE);
    expect(calls).toHaveBeenCalledTimes(4);
    expect(result.current).toEqual({ status: 'ready', data: { n: 4 } });
  });

  test('keeps the last answer up when a refresh fails, and picks up again the minute after', async () => {
    const api = server();
    const { result } = renderHook(() => useSectionData('/b', parse, true));
    await pass(0);
    api.down = true;
    await pass(MINUTE);
    expect(result.current).toEqual({ status: 'ready', data: { n: 1 } });
    api.down = false;
    await pass(MINUTE);
    expect(result.current).toEqual({ status: 'ready', data: { n: 3 } });
  });
});

describe('a section whose first request fails', () => {
  test('says why and can try again', async () => {
    let down = true;
    const rec = { spotId: 't', name: 'Taylor main floor', buildingId: 'taylor', score: 1, walkMinutes: 4, reasons: ['quiet'] };
    vi.stubGlobal('fetch', vi.fn(async () => (down ? json({}, 500) : json({ recommendations: [rec] }))));
    const view = spotView({ id: 'weldon', name: 'D.B. Weldon Library' }, null);
    const summary = groupByBuilding([{ ...view, estimate: estimate(60) }]).get('weldon')!;
    render(createElement(TryInsteadSection, { summary, at: null }));
    fireEvent.click(screen.getByRole('button', { name: 'Try instead' }));
    expect(screen.getByRole('status').textContent).toBe('Loading other spots');
    await pass(0);
    expect(screen.getByRole('status').textContent).toContain("Couldn't load other spots. The server had a problem.");

    down = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await pass(0);
    expect(screen.getByText('Taylor main floor')).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });
});
