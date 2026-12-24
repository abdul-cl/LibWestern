import { afterEach, describe, expect, it, vi } from 'vitest';
import { catchBack } from '@/lib/mobile/back';

afterEach(() => vi.unstubAllGlobals());

/** The browser's class, as far as this goes: the newest one there is hears the press, once. */
function browser() {
  const live: Watcher[] = [];
  class Watcher {
    onclose: (() => void) | null = null;
    constructor() {
      live.push(this);
    }
    destroy(): void {
      if (live.includes(this)) live.splice(live.indexOf(this), 1);
    }
  }
  vi.stubGlobal('window', { CloseWatcher: Watcher });
  return {
    live,
    /** The device's Back; false when the page did not catch it, so the browser goes back. */
    press(): boolean {
      const watcher = live.pop();
      watcher?.onclose?.();
      return watcher !== undefined;
    },
  };
}

describe('catchBack', () => {
  it('takes one press of Back in place of the browser', () => {
    const b = browser();
    const onBack = vi.fn();
    catchBack(onBack);
    expect(b.press()).toBe(true);
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(b.press()).toBe(false);
  });

  it('leaves Back alone once undone', () => {
    const b = browser();
    const onBack = vi.fn();
    catchBack(onBack)();
    expect(b.press()).toBe(false);
    expect(onBack).not.toHaveBeenCalled();
  });

  it('can be undone after the press', () => {
    const b = browser();
    const undo = catchBack(() => {});
    b.press();
    expect(undo).not.toThrow();
  });

  it('does nothing in a browser that cannot', () => {
    vi.stubGlobal('window', {});
    expect(catchBack(() => {})).not.toThrow();
  });
});
