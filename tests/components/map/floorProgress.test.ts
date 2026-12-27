import { describe, expect, test } from 'vitest';
import { AT_ONCE, createFloorMover, type Progress } from '@/components/map/floor/progress';

const FRAME = 1 / 60;
const PARTS = ['lift', 'stand', 'glow', 'show'] as const;

/** Runs it until it says it is done; every frame's progress, and how long it took (s). */
function play(mover: ReturnType<typeof createFloorMover>, atMost = 5) {
  const frames: Progress[] = [];
  let time = 0;
  while (time < atMost) {
    time += FRAME;
    const more = mover.step(FRAME);
    frames.push({ ...mover.now });
    if (!more) break;
  }
  return { frames, time };
}
const biggestStep = (frames: Progress[], part: (typeof PARTS)[number]) => Math.max(...frames.slice(1).map((f, i) => Math.abs(f[part] - frames[i][part])));

describe('a floor that opens', () => {
  test('comes out of its building, then stands its walls up, and glows last', () => {
    const { frames, time } = play(createFloorMover());
    expect(frames.at(-1)).toEqual({ lift: 1, stand: 1, glow: 1, show: 1 });
    expect(time).toBeLessThan(1);
    const half = (part: (typeof PARTS)[number]) => frames.findIndex(f => f[part] >= 0.5);
    expect(half('show')).toBeLessThan(half('lift'));
    expect(half('lift')).toBeLessThan(half('stand'));
    expect(half('stand')).toBeLessThan(half('glow'));
    for (const part of PARTS) expect(biggestStep(frames, part), part).toBeLessThan(0.3);
  });

  test('rests when it is there', () => {
    const mover = createFloorMover();
    play(mover);
    expect(mover.step(FRAME)).toBe(false);
    mover.aim(true);
    expect(mover.step(FRAME)).toBe(false);
  });

  test('is there at once when it must not move', () => {
    const mover = createFloorMover();
    expect(mover.step(AT_ONCE)).toBe(false);
    expect(mover.now).toEqual({ lift: 1, stand: 1, glow: 1, show: 1 });
  });
});

describe('a floor that closes', () => {
  test('goes back the way it came, and faster', () => {
    const mover = createFloorMover();
    const opening = play(mover);
    mover.aim(false);
    const closing = play(mover);
    expect(mover.now).toEqual({ lift: 0, stand: 0, glow: 0, show: 0 });
    expect(closing.time).toBeLessThan(opening.time * 0.7);
  });

  test('sets off from wherever it had come to, with no jump either way', () => {
    const mover = createFloorMover();
    for (let i = 0; i < 20; i++) mover.step(FRAME);
    const halfway = { ...mover.now };
    expect(halfway.lift).toBeGreaterThan(0.5);
    expect(halfway.stand).toBeLessThan(1);
    mover.aim(false);
    mover.step(FRAME);
    for (const part of PARTS) expect(Math.abs(mover.now[part] - halfway[part]), part).toBeLessThan(0.35);
    for (let i = 0; i < 8; i++) mover.step(FRAME);
    const back = { ...mover.now };
    mover.aim(true);
    const { frames } = play(mover);
    for (const part of PARTS) expect(frames[0][part], part).toBeGreaterThanOrEqual(back[part] - 1e-9);
    expect(frames.at(-1)).toEqual({ lift: 1, stand: 1, glow: 1, show: 1 });
  });
});
