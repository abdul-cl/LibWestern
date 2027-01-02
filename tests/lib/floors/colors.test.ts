import { describe, expect, it } from 'vitest';
import { HEAT_GRADIENT, HEAT_STOPS, heatColor, heatRgb } from '@/lib/floors/colors';

describe('heat colours', () => {
  it('start and end on the ends of the scale, also past them', () => {
    expect(heatRgb(0)).toEqual([0x94, 0x38, 0x37]);
    expect(heatRgb(1)).toEqual([0xbb, 0xe0, 0x8d]);
    expect(heatRgb(-1)).toEqual(heatRgb(0));
    expect(heatRgb(2)).toEqual(heatRgb(1));
  });

  it('mix evenly between two stops', () => {
    expect(heatRgb(0.85)).toEqual([0xd4, 0xb2, 0x53]);
    expect(heatRgb(0.925)).toEqual([200, 201, 112]);
    expect(heatColor(0.85)).toBe('rgb(212 178 83)');
  });

  it('get lighter all the way, so the order reads without telling red from green', () => {
    const light = Array.from({ length: 101 }, (_, i) => {
      const [r, g, b] = heatRgb(i / 100).map(v => (v / 255) ** 2.2);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    });
    for (let i = 1; i < light.length; i++) expect(light[i]).toBeGreaterThanOrEqual(light[i - 1] - 1e-3);
  });

  it('are the ones in the key', () => {
    for (const [at, color] of HEAT_STOPS) expect(HEAT_GRADIENT).toContain(`${color} ${at * 100}%`);
  });
});
