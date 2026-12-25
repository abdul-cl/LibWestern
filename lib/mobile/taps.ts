/** The click that ends a tap comes within this long (ms) of the finger lifting, or not at all (a drag, a long press). */
export const TAP_WAIT_MS = 400;

export interface TapWatch {
  /** Runs `run` now or, during a press, once the click that ends it has come. A later call replaces it. Returns the undo. */
  afterTap(run: () => void): () => void;
  stop(): void;
}

/**
 * Knows when a tap has fully finished. After a finger lifts (pointerup) the browser still sends the mouse events and the
 * click it makes of the tap, and the first of them moves focus to whatever was tapped, so focus set before the click is
 * lost. Give it the window: it has to hear the press and the click before anything can keep them from it.
 */
export function watchTaps(target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>): TapWatch {
  let pressed = false;
  let waiting: (() => void) | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const down = () => {
    pressed = true;
  };
  const over = () => {
    clearTimeout(timer);
    pressed = false;
    const run = waiting;
    waiting = null;
    run?.();
  };
  target.addEventListener('pointerdown', down, { capture: true, passive: true });
  target.addEventListener('click', over, { capture: true, passive: true });

  return {
    afterTap(run) {
      if (!pressed) {
        run();
        return () => {};
      }
      waiting = run;
      clearTimeout(timer);
      timer = setTimeout(over, TAP_WAIT_MS);
      return () => {
        if (waiting === run) waiting = null;
      };
    },
    stop() {
      clearTimeout(timer);
      waiting = null;
      target.removeEventListener('pointerdown', down, { capture: true });
      target.removeEventListener('click', over, { capture: true });
    },
  };
}
