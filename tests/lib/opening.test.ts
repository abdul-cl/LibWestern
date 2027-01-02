import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cameraStart } from '@/lib/map/geometry';
import { HALF_RATIO, PHONE_QUERY } from '@/lib/mobile/layout';
import { CAMERA_EASE_MS, createOpening, easeStep, LABELS_AT_MS, REDUCED_FADE_MS, stepBack } from '@/lib/opening';

const CUTS = ['pointerdown', 'wheel', 'keydown', 'pagehide'];

/** An opening on a stand-in page. */
function setUp({ reduced = false } = {}) {
  const root = { dataset: {} as DOMStringMap };
  const input = new EventTarget();
  const listening = { add: vi.spyOn(input, 'addEventListener'), remove: vi.spyOn(input, 'removeEventListener') };
  const opening = createOpening(() => ({ root, input, reducedMotion: () => reduced }));
  const onCut = vi.fn();
  return { opening, onCut, listening, phase: () => root.dataset.opening, send: (type: string) => input.dispatchEvent(new Event(type)) };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('the opening', () => {
  test('marks the page once it appears, and waits for the map however long that takes', () => {
    const { opening, phase } = setUp();
    expect(phase()).toBeUndefined();
    opening.begin();
    expect(phase()).toBe('loading');
    vi.advanceTimersByTime(60_000);
    expect(phase()).toBe('loading');
  });

  test('from the first frame: the map, the labels at 380 ms, done at 900 ms', () => {
    const { opening, onCut, phase } = setUp();
    opening.begin();
    expect(opening.ready(onCut)).toBe(true);
    expect(phase()).toBe('map');
    vi.advanceTimersByTime(379);
    expect(phase()).toBe('map');
    vi.advanceTimersByTime(1);
    expect(phase()).toBe('labels');
    vi.advanceTimersByTime(519);
    expect(phase()).toBe('labels');
    vi.advanceTimersByTime(1);
    expect(phase()).toBe('done');
    expect(vi.getTimerCount()).toBe(0);
    expect(onCut).not.toHaveBeenCalled();
  });

  test.each(CUTS)('%s shows everything at once, whatever phase it is in', type => {
    for (const after of [0, 200, LABELS_AT_MS, 700]) {
      const { opening, onCut, phase, send } = setUp();
      opening.begin();
      opening.ready(onCut);
      vi.advanceTimersByTime(after);
      send(type);
      expect(phase()).toBe('done');
      expect(vi.getTimerCount()).toBe(0);
      send(type);
      expect(onCut).toHaveBeenCalledTimes(1);
    }
  });

  test('input while the map is still loading does not use the opening up', () => {
    const { opening, onCut, phase, send } = setUp();
    opening.begin();
    for (const type of CUTS) send(type);
    expect(phase()).toBe('loading');
    expect(opening.ready(onCut)).toBe(true);
    expect(phase()).toBe('map');
  });

  test('stops listening when it is over, however it ends', () => {
    for (const end of ['by itself', 'cut']) {
      const { opening, onCut, listening, send } = setUp();
      opening.ready(onCut);
      if (end === 'cut') send('keydown');
      else vi.advanceTimersByTime(CAMERA_EASE_MS);
      const listeners = (calls: unknown[][]) => calls.map(([type]) => type).sort();
      expect(listeners(listening.add.mock.calls)).toEqual([...CUTS].sort());
      expect(listeners(listening.remove.mock.calls)).toEqual([...CUTS].sort());
      expect(onCut).toHaveBeenCalledTimes(end === 'cut' ? 1 : 0);
      send('pointerdown');
      expect(onCut).toHaveBeenCalledTimes(end === 'cut' ? 1 : 0);
    }
  });

  test('plays once: coming back to the page finds everything already there', () => {
    const { opening, onCut, phase } = setUp();
    opening.begin();
    expect([opening.willEase(), opening.playing()]).toEqual([true, true]);
    opening.ready(onCut);
    vi.advanceTimersByTime(CAMERA_EASE_MS - 1);
    expect(opening.playing()).toBe(true);
    vi.advanceTimersByTime(1);
    opening.begin();
    expect(phase()).toBe('done');
    expect([opening.willEase(), opening.playing()]).toEqual([false, false]);
    expect(opening.ready(onCut)).toBe(false);
    expect(phase()).toBe('done');
    expect(vi.getTimerCount()).toBe(0);
  });

  test('leaving before the map is there saves it for the next visit', () => {
    const { opening, onCut, phase } = setUp();
    opening.begin();
    opening.begin();
    expect(phase()).toBe('loading');
    expect(opening.ready(onCut)).toBe(true);
  });

  test('with no map to show, skip leaves nothing hidden', () => {
    const { opening, onCut, phase } = setUp();
    opening.begin();
    opening.skip();
    expect(phase()).toBe('done');
    expect(opening.ready(onCut)).toBe(false);
    expect(phase()).toBe('done');
  });

  test('with reduced motion: map and labels in one 160 ms fade, and the camera stays put', () => {
    const { opening, onCut, phase, send } = setUp({ reduced: true });
    opening.begin();
    expect(opening.willEase()).toBe(false);
    expect(opening.ready(onCut)).toBe(false);
    expect(phase()).toBe('labels');
    vi.advanceTimersByTime(159);
    expect(phase()).toBe('labels');
    vi.advanceTimersByTime(1);
    expect(phase()).toBe('done');

    const cut = setUp({ reduced: true });
    cut.opening.ready(cut.onCut);
    cut.send('pointerdown');
    expect(cut.phase()).toBe('done');
    send('pointerdown');
    expect(phase()).toBe('done');
  });
});

describe('the camera', () => {
  const start = cameraStart({ minX: -900, maxX: 900, minZ: -900, maxZ: 900 });

  test('waits 6% farther back along the same line of sight', () => {
    const at = stepBack(start);
    start.position.forEach((v, i) => expect(at[i]).toBeCloseTo(v * 1.06, 9));
    expect(Math.hypot(...at)).toBeCloseTo(900 * 1.06, 9);
  });

  test('steps back from its target, not from the middle of the map', () => {
    const at = stepBack({ position: [110, 200, 50], target: [10, 0, 50] });
    expect(at[0]).toBeCloseTo(116, 9);
    expect(at[1]).toBeCloseTo(212, 9);
    expect(at[2]).toBeCloseTo(50, 9);
  });

  /** The share of the way still to go after `ms`, moving in frames of `frame` ms. */
  function remaining(ms: number, frame: number): number {
    let left = CAMERA_EASE_MS;
    let way = 1;
    for (let t = 0; t < ms; t += frame) {
      const dt = Math.min(frame, ms - t);
      way *= 1 - easeStep(left / 1000, dt / 1000);
      left -= dt;
    }
    return way;
  }

  test.each([7, 1000 / 60, 40, 100])('eases out as a cubic, whatever the frame rate (%d ms frames)', frame => {
    expect(remaining(CAMERA_EASE_MS / 4, frame)).toBeCloseTo(0.75 ** 3, 9);
    expect(remaining(CAMERA_EASE_MS / 2, frame)).toBeCloseTo(0.5 ** 3, 9);
    expect(remaining((CAMERA_EASE_MS * 3) / 4, frame)).toBeCloseTo(0.25 ** 3, 9);
    expect(remaining(CAMERA_EASE_MS, frame)).toBeCloseTo(0, 9);
  });

  test('lands on the last frame, and stays landed after it', () => {
    expect(easeStep(0.01, 0.01)).toBe(1);
    expect(easeStep(0.01, 0.016)).toBe(1);
    expect(easeStep(0, 0.016)).toBe(1);
  });
});

describe('intro.css keeps the other half of the time', () => {
  const css = readFileSync(new URL('../../app/styles/intro.css', import.meta.url), 'utf8');
  const [normal, reduced] = css.split('@media (prefers-reduced-motion: reduce)');
  const value = (block: string, name: string) => new RegExp(`--opening-${name}: ([^;]+);`).exec(block)?.[1];

  test('the fades and the rise', () => {
    expect(['map', 'labels', 'sheet', 'rise'].map(n => value(normal, n))).toEqual(['420ms', '260ms', '280ms', '14px']);
  });

  test('each fade is over before the last phase would cut it off', () => {
    expect(parseInt(value(normal, 'map') ?? '')).toBeLessThanOrEqual(CAMERA_EASE_MS);
    expect(LABELS_AT_MS + parseInt(value(normal, 'labels') ?? '')).toBeLessThanOrEqual(CAMERA_EASE_MS);
  });

  test('with reduced motion there is one short fade, and nothing rises', () => {
    for (const fade of ['map', 'labels', 'sheet']) expect(value(reduced, fade)).toBe(`${REDUCED_FADE_MS}ms`);
    expect(value(reduced, 'rise')).toBe('0px');
  });

  test('the slow-load line waits 1.2 s', () => {
    expect(css).toMatch(/\.map-page \{\s*animation: map-slow 1ms 1\.2s forwards;/);
  });

  test('on what the app calls a phone, the line keeps clear of the half-open sheet', () => {
    const phone = css.split(`@media ${PHONE_QUERY} {`)[1];
    expect(phone).toMatch(new RegExp(`\\.map-note \\{\\s*bottom: ${Math.round(HALF_RATIO * 100)}%;`));
  });
});
