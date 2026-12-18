import { TOUCH } from 'three';
import { describe, expect, test } from 'vitest';
import { controlSettings } from '@/lib/map/controls';

describe('controlSettings', () => {
  test('desktop: rotate on, wider tilt, no touch override', () => {
    const s = controlSettings(false);
    expect(s.enableRotate).toBe(true);
    expect(s.maxPolarAngle).toBe(1.2);
    expect(s.touches).toBeUndefined();
    expect('touches' in s).toBe(false);
  });

  test('touch: rotate off, flatter tilt, one finger pans and two dolly-pan', () => {
    const s = controlSettings(true);
    expect(s.enableRotate).toBe(false);
    expect(s.maxPolarAngle).toBe(1.05);
    expect(s.touches).toEqual({ ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_PAN });
  });

  test('both zoom toward the cursor with the shared limits', () => {
    for (const coarse of [false, true]) {
      expect(controlSettings(coarse)).toMatchObject({
        zoomToCursor: true,
        screenSpacePanning: false,
        minDistance: 60,
        maxDistance: 2600,
        dampingFactor: 0.08,
      });
    }
  });
});
