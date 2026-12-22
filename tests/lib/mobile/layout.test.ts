import { describe, expect, it } from 'vitest';
import { handleTarget, scrollTopFor, sheetStateAt, sheetStops, visibleFocusY } from '@/lib/mobile/layout';

describe('sheetStops', () => {
  it('uses the fixed peek and the half ratio on a tall stage', () => {
    expect(sheetStops(800)).toEqual({ peek: 136, half: 440, full: 800 });
  });
  it('caps the peek at 40% of a short stage', () => {
    expect(sheetStops(300)).toEqual({ peek: 120, half: 165, full: 300 });
  });
  it('raises the peek by the bottom inset (the home indicator), so the same header shows above it', () => {
    expect(sheetStops(800, 34)).toEqual({ peek: 170, half: 440, full: 800 });
    expect(sheetStops(300, 21)).toEqual({ peek: 141, half: 165, full: 300 });
  });
  it('rounds a fractional inset and never peeks past the full height', () => {
    expect(sheetStops(800, 20.4).peek).toBe(156);
    expect(sheetStops(40, 34)).toEqual({ peek: 40, half: 40, full: 40 });
    expect(sheetStops(0, 34)).toEqual({ peek: 0, half: 0, full: 0 });
  });
});

describe('scrollTopFor', () => {
  const stops = sheetStops(800);
  it('is the stop height minus the peek', () => {
    expect(scrollTopFor('peek', stops)).toBe(0);
    expect(scrollTopFor('half', stops)).toBe(304);
    expect(scrollTopFor('full', stops)).toBe(664);
  });
});

describe('sheetStateAt', () => {
  const stops = sheetStops(800);
  it('picks the nearest stop', () => {
    expect(sheetStateAt(0, stops)).toBe('peek');
    expect(sheetStateAt(304, stops)).toBe('half');
    expect(sheetStateAt(664, stops)).toBe('full');
  });
  it('sends a tie to the lower stop', () => {
    expect(sheetStateAt(152, stops)).toBe('peek');
    expect(sheetStateAt(153, stops)).toBe('half');
  });
});

describe('handleTarget', () => {
  it('steps peek to half, half to full, and full back to half', () => {
    expect(handleTarget('peek')).toBe('half');
    expect(handleTarget('half')).toBe('full');
    expect(handleTarget('full')).toBe('half');
  });
});

describe('visibleFocusY', () => {
  it('is the middle of the visible map as a fraction of the stage', () => {
    expect(visibleFocusY(615, 277)).toBeCloseTo(0.2252, 4);
  });
  it('is clamped to 0.15..0.5', () => {
    expect(visibleFocusY(615, 100)).toBe(0.15);
    expect(visibleFocusY(615, 2000)).toBe(0.5);
  });
});
