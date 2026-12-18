import { describe, expect, test } from 'vitest';
import { pointerNdc } from '@/lib/map/pointer';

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
