import { describe, expect, test } from 'vitest';
import { isTap, nearestBox, tapSlop, TAP_MAX_MS } from '@/lib/map/tap';

const down = { x: 100, y: 100, t: 0 };

describe('isTap', () => {
  test('mouse allows 4 px, touch allows 10 px', () => {
    expect(isTap(down, { x: 104, y: 100, t: 50 }, 'mouse')).toBe(true);
    expect(isTap(down, { x: 106, y: 100, t: 50 }, 'mouse')).toBe(false);
    expect(isTap(down, { x: 107, y: 106, t: 50 }, 'touch')).toBe(true);
    expect(isTap(down, { x: 112, y: 100, t: 50 }, 'touch')).toBe(false);
  });
  test('too long a press is not a tap', () => {
    expect(isTap(down, { x: 100, y: 100, t: TAP_MAX_MS }, 'touch')).toBe(true);
    expect(isTap(down, { x: 100, y: 100, t: TAP_MAX_MS + 1 }, 'touch')).toBe(false);
  });
  test('pen counts as a mouse', () => {
    expect(tapSlop('pen')).toBe(tapSlop('mouse'));
    expect(tapSlop('touch')).toBeGreaterThan(tapSlop('mouse'));
  });
});

describe('nearestBox', () => {
  const plate = { left: 100, top: 100, right: 154, bottom: 124 };
  const dot = { left: 160, top: 128, right: 182, bottom: 152 };

  test('the box under the finger wins, whichever is on top', () => {
    expect(nearestBox(150, 110, [dot, plate])).toBe(1);
    expect(nearestBox(170, 140, [plate, dot])).toBe(1);
  });

  test('between boxes it is the nearer one, measured to its edge', () => {
    expect(nearestBox(156, 124, [dot, plate])).toBe(1); // 2px from the plate, 5.7px from the dot
    expect(nearestBox(159, 128, [plate, dot])).toBe(1);
  });

  test('of equals the first, and none of none', () => {
    expect(nearestBox(110, 110, [plate, plate])).toBe(0);
    expect(nearestBox(110, 110, [])).toBe(-1);
  });
});
