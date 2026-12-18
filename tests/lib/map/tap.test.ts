import { describe, expect, test } from 'vitest';
import { isTap, tapSlop, TAP_MAX_MS } from '@/lib/map/tap';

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
