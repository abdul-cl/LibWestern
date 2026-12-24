import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { GLIDE_LONGEST_MS, GLIDE_QUIET_MS, watchGlide } from '@/components/popup/useGliding';
import { createAnchorStore } from '@/lib/map/anchors';

const FRAME = 16;

/** A map with Weldon at `y` px down it, and a watch on a glide that is about to bring it into place. */
function map(y: number) {
  const anchors = createAnchorStore();
  const put = (at: number) => anchors.setAnchor('weldon', { x: 500, y: at, onScreen: true, behind: false });
  put(y);
  anchors.flush();
  const settled = vi.fn();
  const stop = watchGlide(anchors, 'weldon', settled);
  /** One frame of the scene, `ms` after the last, with the building at `at`. */
  const frame = (at: number, ms = FRAME) => {
    vi.advanceTimersByTime(ms);
    put(at);
    anchors.flush();
  };
  return { anchors, settled, stop, frame, y };
}

/** Plays the camera's glide (it closes in on its goal at `rate` per second); returns where the building was when it settled. */
function glide(m: ReturnType<typeof map>, goal: number, { rate = 10, ms = FRAME } = {}): { at: number; after: number } | null {
  let at = m.y;
  for (let t = ms; t < 3000; t += ms) {
    at = goal + (at - goal) * Math.exp((-rate * ms) / 1000);
    m.frame(at, ms);
    if (m.settled.mock.calls.length > 0) return { at, after: t };
  }
  return null;
}

beforeEach(() => {
  vi.useFakeTimers();
  // Node has no animation frames.
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => setTimeout(run, FRAME));
  vi.stubGlobal('cancelAnimationFrame', (id: ReturnType<typeof setTimeout>) => clearTimeout(id));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('watchGlide', () => {
  test.each([
    ['a long glide', 100, 700],
    ['a short one', 600, 660],
    ['one going up', 900, 300],
  ])('%s has settled when the building is almost where it lands', (_name, from, goal) => {
    const m = map(from);
    const end = glide(m, goal);
    expect(m.settled).toHaveBeenCalledTimes(1);
    expect(Math.abs(end!.at - goal)).toBeLessThan(14);
    expect(end!.after).toBeLessThan(600);
  });

  test('the frame rate makes little difference', () => {
    for (const ms of [7, 16, 33, 66]) {
      const end = glide(map(100), 700, { ms });
      expect(Math.abs(end!.at - 700)).toBeLessThan(16);
    }
  });

  test('a glide that starts slowly is not taken for one that has ended', () => {
    const m = map(100);
    for (const y of [100.4, 101.2, 102.4]) m.frame(y);
    expect(m.settled).not.toHaveBeenCalled();
    expect(Math.abs(glide(m, 700)!.at - 700)).toBeLessThan(14);
  });

  test('a building that was there already settles after a short quiet spell', () => {
    const m = map(500);
    vi.advanceTimersByTime(GLIDE_QUIET_MS - 1);
    expect(m.settled).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2 * FRAME);
    expect(m.settled).toHaveBeenCalledTimes(1);
  });

  test('a page too busy to draw is not a quiet one: the glide is still to come', () => {
    let busy = 0;
    const clock = performance.now.bind(performance);
    vi.spyOn(performance, 'now').mockImplementation(() => clock() + busy);
    const m = map(100);
    busy = 600;
    vi.advanceTimersByTime(2 * FRAME);
    expect(m.settled).not.toHaveBeenCalled();
    expect(Math.abs(glide(m, 700)!.at - 700)).toBeLessThan(14);
  });

  test('so does one whose glide stops short: the reader took hold of the map', () => {
    const m = map(100);
    for (const y of [180, 250, 310]) m.frame(y);
    expect(m.settled).not.toHaveBeenCalled();
    vi.advanceTimersByTime(GLIDE_QUIET_MS + 2 * FRAME);
    expect(m.settled).toHaveBeenCalledTimes(1);
  });

  test('dragging on does not keep the popup away for good', () => {
    const m = map(100);
    let y = 100;
    for (let t = 0; t < GLIDE_LONGEST_MS + 100; t += FRAME) m.frame((y += 10));
    expect(m.settled).toHaveBeenCalledTimes(1);
  });

  test('a building the scene has not placed yet does not hold it up either', () => {
    const settled = vi.fn();
    watchGlide(createAnchorStore(), 'weldon', settled);
    vi.advanceTimersByTime(GLIDE_QUIET_MS + 2 * FRAME);
    expect(settled).toHaveBeenCalledTimes(1);
  });

  test('stopped (the popup closed), it says nothing and leaves nothing running', () => {
    const m = map(100);
    m.frame(200);
    m.stop();
    m.frame(200.1);
    vi.advanceTimersByTime(5000);
    expect(m.settled).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  test('once settled it leaves nothing running', () => {
    const m = map(100);
    glide(m, 700);
    expect(vi.getTimerCount()).toBe(0);
    m.frame(300);
    expect(m.settled).toHaveBeenCalledTimes(1);
  });
});
