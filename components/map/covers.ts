import type { AnchorStore, Box } from '@/lib/map/anchors';

// What lies over the map: the open building's popup, the key, Reset view, the map credit and the stale-data line. The
// labels and the edge pointers make way for all of it, so that none ever shows half under something else.

export interface Covers {
  /** The boxes over the map now, in stage px; live. */
  readonly boxes: ReadonlyArray<Readonly<Box>>;
  /** Says where `what` lies over the map now or, with null, that it no longer does. `box` is kept, not copied. */
  put(what: object, box: Readonly<Box> | null): void;
  /** Runs `fn` after every change. Returns the undo. */
  onChange(fn: () => void): () => void;
}

function createCovers(): Covers {
  const over = new Map<object, Readonly<Box>>();
  const boxes: Readonly<Box>[] = [];
  const list = (box: Readonly<Box>) => boxes.push(box);
  let listener: (() => void) | null = null;
  return {
    boxes,
    put(what, box) {
      if (box) over.set(what, box);
      else over.delete(what);
      boxes.length = 0;
      over.forEach(list);
      listener?.();
    },
    onChange(fn) {
      listener = fn;
      return () => {
        if (listener === fn) listener = null;
      };
    },
  };
}

/** One for each map, found by the anchor store that everything on the map already shares. */
const maps = new WeakMap<AnchorStore, Covers>();

export function coversOf(anchors: AnchorStore): Covers {
  let covers = maps.get(anchors);
  if (!covers) maps.set(anchors, (covers = createCovers()));
  return covers;
}

/** What the desktop layout keeps over the map. The line about stale data has no size while it says nothing. */
const CONTROLS = '.legend, .reset-view, .attribution, .stale';

/** Keeps `covers` up to date with where the controls lie over `stage`. Returns the undo. */
export function coverControls(stage: HTMLElement, covers: Covers): () => void {
  const controls = Array.from(stage.closest('.app')?.querySelectorAll(CONTROLS) ?? []);
  const measure = () => {
    const origin = stage.getBoundingClientRect();
    for (const control of controls) {
      const { left, top, width, height } = control.getBoundingClientRect();
      const x = left - origin.left;
      const y = top - origin.top;
      covers.put(control, width > 0 && height > 0 ? { left: x, top: y, right: x + width, bottom: y + height } : null);
    }
  };
  measure();
  const sizes = new ResizeObserver(measure);
  for (const el of [stage, ...controls]) sizes.observe(el);
  return () => {
    sizes.disconnect();
    for (const control of controls) covers.put(control, null);
  };
}
