import { describe, expect, test } from 'vitest';
import { clickPointerType, pointerNdc } from '@/lib/map/pointer';

describe('pointerNdc', () => {
  const rect = { left: 0, top: 56, width: 1000, height: 600 };
  test('subtracts the stage offset', () => {
    expect(pointerNdc(500, 56, rect)).toEqual({ x: 0, y: 1 });
    expect(pointerNdc(500, 356, rect)).toEqual({ x: 0, y: 0 });
    expect(pointerNdc(1000, 656, rect)).toEqual({ x: 1, y: -1 });
  });
  test('handles a left offset', () => {
    expect(pointerNdc(300, 56, { ...rect, left: 100, width: 400 })).toEqual({ x: 0, y: 1 });
  });
});

describe('clickPointerType', () => {
  test("a click's own pointer type wins (a click is a PointerEvent in current browsers)", () => {
    expect(clickPointerType({ pointerType: 'touch' }, 'mouse')).toBe('touch');
    expect(clickPointerType({ pointerType: 'mouse' }, 'touch')).toBe('mouse');
    expect(clickPointerType({ pointerType: 'pen' }, null)).toBe('pen');
  });
  test('a click without one (older Safari sends a plain MouseEvent) takes the type of the press it ended', () => {
    expect(clickPointerType({}, 'touch')).toBe('touch');
    expect(clickPointerType({ pointerType: '' }, 'touch')).toBe('touch');
    expect(clickPointerType({ pointerType: undefined }, 'pen')).toBe('pen');
  });
  test('with neither, it is a mouse', () => {
    expect(clickPointerType({}, null)).toBe('mouse');
    expect(clickPointerType({ pointerType: '' }, '')).toBe('mouse');
  });
});
