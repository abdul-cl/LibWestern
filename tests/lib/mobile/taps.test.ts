import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TAP_WAIT_MS, watchTaps } from '@/lib/mobile/taps';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function page() {
  const target = new EventTarget();
  const taps = watchTaps(target);
  const run = vi.fn();
  return { target, taps, run, send: (type: string) => target.dispatchEvent(new Event(type)) };
}

describe('watchTaps', () => {
  it('runs at once when nothing is being pressed', () => {
    const { taps, run } = page();
    taps.afterTap(run);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('waits for the click that ends a tap', () => {
    const { taps, run, send } = page();
    send('pointerdown');
    send('pointerup');
    taps.afterTap(run);
    send('mousedown');
    send('mouseup');
    expect(run).not.toHaveBeenCalled();
    send('click');
    expect(run).toHaveBeenCalledTimes(1);
    vi.runAllTimers();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('runs at once from the click itself', () => {
    const { target, taps, run, send } = page();
    target.addEventListener('click', () => taps.afterTap(run));
    send('pointerdown');
    send('pointerup');
    send('click');
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('hears the click even if a later listener keeps it from everyone else', () => {
    const { target, taps, run, send } = page();
    target.addEventListener('click', e => e.stopImmediatePropagation(), true);
    send('pointerdown');
    taps.afterTap(run);
    send('click');
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('gives up on a click that never comes', () => {
    const { taps, run, send } = page();
    send('pointerdown');
    send('pointerup');
    taps.afterTap(run);
    vi.advanceTimersByTime(TAP_WAIT_MS - 1);
    expect(run).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('does nothing once undone', () => {
    const { taps, run, send } = page();
    send('pointerdown');
    const undo = taps.afterTap(run);
    undo();
    send('click');
    vi.runAllTimers();
    expect(run).not.toHaveBeenCalled();
  });

  it('keeps only the latest', () => {
    const { taps, run, send } = page();
    const first = vi.fn();
    send('pointerdown');
    const undoFirst = taps.afterTap(first);
    taps.afterTap(run);
    undoFirst();
    send('click');
    expect(first).not.toHaveBeenCalled();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('stops listening and waiting', () => {
    const { taps, run, send } = page();
    send('pointerdown');
    taps.afterTap(run);
    taps.stop();
    send('click');
    vi.runAllTimers();
    expect(run).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});
