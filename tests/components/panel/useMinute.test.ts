import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { onEachMinute } from '@/components/panel/useMinute';

function fakePage(hidden = false) {
  const page = Object.assign(new EventTarget(), { hidden });
  const setHidden = (h: boolean) => {
    page.hidden = h;
    page.dispatchEvent(new Event('visibilitychange'));
  };
  return { page, setHidden };
}

/** The clock times at which the callback ran. */
function record() {
  const at: string[] = [];
  return { at, run: () => at.push(new Date().toISOString().slice(11, 19)) };
}

beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-22T15:29:40Z') }));
afterEach(() => vi.useRealTimers());

describe('onEachMinute', () => {
  test('runs as each clock minute begins, not a minute after it was started', () => {
    const { at, run } = record();
    onEachMinute(run, fakePage().page);
    vi.advanceTimersByTime(19_999);
    expect(at).toEqual([]);
    vi.advanceTimersByTime(60_001);
    expect(at).toEqual(['15:30:00', '15:31:00']);
  });

  test('waits while the page is hidden, then runs at once and picks up the clock again', () => {
    const { at, run } = record();
    const { page, setHidden } = fakePage();
    onEachMinute(run, page);
    setHidden(true);
    vi.advanceTimersByTime(5 * 60_000 + 5_000);
    expect(at).toEqual([]);
    setHidden(false);
    expect(at).toEqual(['15:34:45']);
    vi.advanceTimersByTime(15_000);
    expect(at).toEqual(['15:34:45', '15:35:00']);
  });

  test('a page opened in the background waits until it is seen', () => {
    const { at, run } = record();
    const { page, setHidden } = fakePage(true);
    onEachMinute(run, page);
    vi.advanceTimersByTime(60_000);
    expect(at).toEqual([]);
    setHidden(false);
    expect(at).toEqual(['15:30:40']);
  });

  test('stop leaves no timer and no listener', () => {
    const { at, run } = record();
    const { page, setHidden } = fakePage();
    onEachMinute(run, page)();
    expect(vi.getTimerCount()).toBe(0);
    setHidden(false);
    vi.advanceTimersByTime(120_000);
    expect(at).toEqual([]);
  });
});
