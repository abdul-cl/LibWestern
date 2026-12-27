import { describe, expect, test, vi } from 'vitest';
import { createFloorFocus } from '@/components/floor/focus';

describe('what is lit up on an open floor', () => {
  test('is what is pointed at, else what was picked', () => {
    const focus = createFloorFocus();
    expect(focus.lit()).toBeNull();
    focus.pick('area/windows');
    expect(focus.lit()).toBe('area/windows');
    focus.point('room/7');
    expect([focus.lit(), focus.pointed(), focus.picked()]).toEqual(['room/7', 'room/7', 'area/windows']);
    focus.point(null);
    expect(focus.lit()).toBe('area/windows');
  });

  test('is told to everyone who listens, once per change', () => {
    const focus = createFloorFocus();
    const heard = vi.fn();
    const stop = focus.subscribe(heard);
    focus.point('a');
    focus.point('a');
    focus.pick('a');
    focus.pick('a');
    expect(heard).toHaveBeenCalledTimes(2);
    stop();
    focus.point(null);
    expect(heard).toHaveBeenCalledTimes(2);
  });
});
