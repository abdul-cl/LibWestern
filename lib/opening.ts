import type { CameraStart } from '@/lib/map/geometry';

// The opening: once per page load, the map eases in instead of popping up. This keeps its time and writes how far it is on
// <html data-opening>. app/styles/intro.css turns that into fades, and CameraRig brings the camera in.

/** `loading`: no map yet. `map`: it is fading in. `labels`: so is what lies over it. `done`: everything is there. */
export type OpeningPhase = 'loading' | 'map' | 'labels' | 'done';

/** From the scene's first frame (ms): when the labels follow the map, and when the camera lands, which ends the opening. */
export const LABELS_AT_MS = 380;
export const CAMERA_EASE_MS = 900;
/** With reduced motion, the map and its labels share one fade this long instead. */
export const REDUCED_FADE_MS = 160;
/** How much farther from its target the camera waits than in the opening view. */
const STEP_BACK = 0.06;

/** What cuts the opening short. `pagehide`: a page kept for the back button must not come back half shown. */
const CUTS = ['pointerdown', 'wheel', 'keydown', 'pagehide'];

/** What the opening needs of the page it plays on; tests stand in for it. */
interface Page {
  root: Pick<HTMLElement, 'dataset'>;
  input: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;
  reducedMotion(): boolean;
}

export interface Opening {
  /** The map page has appeared. Coming back to it later does not start the opening over. */
  begin(): void;
  /** Whether the camera will ease in, so it should wait a little farther back until then. */
  willEase(): boolean;
  /** Whether it has yet to end. */
  playing(): boolean;
  /**
   * The scene has drawn its first frame, so the opening plays from here. True if the camera eases in with it; `onCut` is then
   * called if something cuts the opening short.
   */
  ready(onCut: () => void): boolean;
  /** Shows everything at once. */
  skip(): void;
}

export function createOpening(page: () => Page): Opening {
  let phase: OpeningPhase = 'loading';
  let timer: ReturnType<typeof setTimeout> | undefined;
  let cut: (() => void) | null = null;

  const enter = (next: OpeningPhase) => {
    phase = next;
    page().root.dataset.opening = next;
  };
  const finish = () => {
    clearTimeout(timer);
    for (const type of CUTS) page().input.removeEventListener(type, skip, true);
    enter('done');
  };
  function skip() {
    if (phase === 'done') return;
    finish();
    cut?.();
  }

  return {
    begin: () => enter(phase),
    willEase: () => phase === 'loading' && !page().reducedMotion(),
    playing: () => phase !== 'done',
    ready(onCut) {
      if (phase !== 'loading') return false;
      // Only from here on: input while the map is loading has nothing to cut short yet, and should not cost it its fade.
      for (const type of CUTS) page().input.addEventListener(type, skip, { capture: true, passive: true });
      if (page().reducedMotion()) {
        enter('labels');
        timer = setTimeout(finish, REDUCED_FADE_MS);
        return false;
      }
      cut = onCut;
      enter('map');
      // One after the other, so labels that come late still get their whole fade.
      timer = setTimeout(() => {
        enter('labels');
        timer = setTimeout(finish, CAMERA_EASE_MS - LABELS_AT_MS);
      }, LABELS_AT_MS);
      return true;
    },
    skip,
  };
}

/** This page load's opening. It outlives the map page, so leaving for All spots and coming back does not replay it. */
export const opening = createOpening(() => ({
  root: document.documentElement,
  input: window,
  reducedMotion: () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
}));

/** Where the camera waits: a little farther back than the opening view, along the same line of sight. */
export function stepBack({ position, target }: CameraStart): CameraStart['position'] {
  const back = (axis: 0 | 1 | 2) => target[axis] + (position[axis] - target[axis]) * (1 + STEP_BACK);
  return [back(0), back(1), back(2)];
}

/**
 * How far to move toward a goal this frame, as a share of what is left, so the whole move slows to a stop as an ease-out cubic
 * and lands on time: with `left` of the total time to go, (left / total)³ of the way remains.
 */
export function easeStep(left: number, dt: number): number {
  return dt >= left ? 1 : 1 - ((left - dt) / left) ** 3;
}
