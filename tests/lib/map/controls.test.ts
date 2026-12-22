import { TOUCH } from 'three';
import { describe, expect, test } from 'vitest';
import { controlSettings } from '@/lib/map/controls';

describe('controlSettings', () => {
  test('desktop: rotate on, wider tilt, the library default touches (one finger pans, two dolly-rotate)', () => {
    const s = controlSettings(false);
    expect(s.enableRotate).toBe(true);
    expect(s.maxPolarAngle).toBe(1.2);
    expect(s.touches).toEqual({ ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_ROTATE });
  });

  test('touch: rotate off, flatter tilt, one finger pans and two dolly-pan', () => {
    const s = controlSettings(true);
    expect(s.enableRotate).toBe(false);
    expect(s.maxPolarAngle).toBe(1.05);
    expect(s.touches).toEqual({ ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_PAN });
  });

  test('both damp and zoom toward the cursor or fingers, with the shared limits', () => {
    for (const coarse of [false, true]) {
      expect(controlSettings(coarse)).toMatchObject({
        enableDamping: true,
        dampingFactor: 0.08,
        zoomToCursor: true,
        screenSpacePanning: false,
        minDistance: 60,
        maxDistance: 2600,
      });
    }
  });

  test('both kinds set the same fields, so switching in place (no remount) leaves nothing of the other kind', () => {
    expect(Object.keys(controlSettings(true)).sort()).toEqual(Object.keys(controlSettings(false)).sort());
    // Applying touch settings and then desktop ones gives exactly the desktop settings.
    const controls = { ...controlSettings(true) };
    Object.assign(controls, controlSettings(false));
    expect(controls).toEqual(controlSettings(false));
  });
});
