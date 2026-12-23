import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { startPolling } from '@/lib/map/useSpots';

function fakeDoc(hidden = false) {
  const doc = Object.assign(new EventTarget(), { hidden });
  const set = (h: boolean) => {
    doc.hidden = h;
    doc.dispatchEvent(new Event('visibilitychange'));
  };
  return { doc, set };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('startPolling', () => {
  test('runs at once, then on each interval', () => {
    const run = vi.fn();
    startPolling(run, 1000, fakeDoc().doc);
    expect(run).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(2000);
    expect(run).toHaveBeenCalledTimes(3);
  });
  test('pauses while hidden and refreshes on return', () => {
    const run = vi.fn();
    const { doc, set } = fakeDoc();
    startPolling(run, 1000, doc);
    set(true);
    vi.advanceTimersByTime(5000);
    expect(run).toHaveBeenCalledTimes(1);
    set(false);
    expect(run).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(1000);
    expect(run).toHaveBeenCalledTimes(3);
  });
  test('a page opened hidden loads once and waits', () => {
    const run = vi.fn();
    startPolling(run, 1000, fakeDoc(true).doc);
    vi.advanceTimersByTime(5000);
    expect(run).toHaveBeenCalledTimes(1);
  });
  test('stop clears the timer and the listener', () => {
    const run = vi.fn();
    const { doc, set } = fakeDoc();
    startPolling(run, 1000, doc)();
    set(false);
    vi.advanceTimersByTime(5000);
    expect(run).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});
