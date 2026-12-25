import { describe, expect, test, vi } from 'vitest';
import { createMovers, createSpotMover, type SpotMotion } from '@/components/map/motion';

const FRAME = 1 / 60;
const AT_REST: SpotMotion = { explode: 0, light: 0, outline: 0 };

describe('createSpotMover', () => {
  test('eases each part of the building to its goal, and then has nothing left to do', () => {
    const mover = createSpotMover();
    const goal: SpotMotion = { explode: 1, light: 0.5, outline: 0 };
    mover.aim(goal);
    let last = 0;
    let frames = 0;
    while (mover.step(FRAME)) {
      expect(mover.motion.explode).toBeGreaterThan(last);
      last = mover.motion.explode;
      frames++;
    }
    expect(mover.motion).toEqual(goal);
    expect(frames).toBeLessThan(60); // well inside a second
    expect(mover.step(FRAME)).toBe(false);
  });

  test('tells everything that shows it at every step, until it leaves', () => {
    const mover = createSpotMover();
    const roof = vi.fn();
    const wall = vi.fn();
    const leave = mover.join(roof);
    mover.join(wall);
    mover.aim({ ...AT_REST, light: 1 });
    mover.step(FRAME);
    expect(roof).toHaveBeenLastCalledWith(mover.motion);
    leave();
    mover.step(FRAME);
    expect(roof).toHaveBeenCalledTimes(1);
    expect(wall).toHaveBeenCalledTimes(2);
  });
});

describe('createMovers', () => {
  const mover = (steps: number) => {
    let left = steps;
    return { step: vi.fn(() => --left > 0) };
  };

  test('steps only what is moving, and lets go of what has arrived', () => {
    const movers = createMovers();
    const short = mover(1);
    const long = mover(3);
    movers.wake(short);
    movers.wake(long);
    expect(movers.step(FRAME)).toBe(true);
    expect(movers.step(FRAME)).toBe(true);
    expect(movers.step(FRAME)).toBe(false);
    movers.step(FRAME);
    expect(short.step).toHaveBeenCalledTimes(1);
    expect(long.step).toHaveBeenCalledTimes(3);
  });

  test('waking a mover twice steps it once, and a dropped one no more', () => {
    const movers = createMovers();
    const a = mover(9);
    const b = mover(9);
    movers.wake(a);
    movers.wake(a);
    movers.wake(b);
    movers.step(FRAME);
    expect(a.step).toHaveBeenCalledTimes(1);
    movers.drop(a);
    movers.drop(a);
    movers.step(FRAME);
    expect(a.step).toHaveBeenCalledTimes(1);
    expect(b.step).toHaveBeenCalledTimes(2);
  });

  test('a long pause before a frame does not make anything jump', () => {
    const movers = createMovers();
    const spot = createSpotMover();
    spot.aim({ ...AT_REST, explode: 1 });
    movers.wake(spot);
    movers.step(30);
    expect(spot.motion.explode).toBeLessThan(0.5);
  });
});
