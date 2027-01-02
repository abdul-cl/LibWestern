import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { STATUS_COLORS, THEME, statusColor } from '@/lib/map/theme';
import type { Label } from '@/lib/types';

const LABELS: Label[] = ['Lots of space', 'Some space', 'Tight', 'Very unlikely', 'Closed', 'Unknown'];

describe('theme', () => {
  test('every label has a colour', () => {
    for (const l of LABELS) expect(statusColor(l)).toMatch(/^#[0-9a-f]{6}$/);
    expect(Object.keys(STATUS_COLORS).sort()).toEqual([...LABELS].sort());
  });

  test('status colours match the spec', () => {
    expect(STATUS_COLORS).toEqual({
      'Lots of space': '#9cbf8e',
      'Some space': '#e0b25c',
      Tight: '#d9895b',
      'Very unlikely': '#c4625a',
      Closed: '#6e6a66',
      Unknown: '#8a8072',
    });
  });

  test('closed is a grey, so that it is no study building in beige, and stays clear of unknown', () => {
    const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    const [closed, unknown] = [rgb(STATUS_COLORS.Closed), rgb(STATUS_COLORS.Unknown)];
    expect(Math.max(...closed) - Math.min(...closed)).toBeLessThan(10);
    expect(Math.max(...closed.map((c, i) => Math.abs(c - unknown[i])))).toBeGreaterThan(20);
  });

  test('the colours shared with the stylesheet match tokens.css', () => {
    const css = readFileSync(new URL('../../../app/styles/tokens.css', import.meta.url), 'utf8');
    const tokens = new Map([...css.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/g)].map(m => [m[1], m[2]]));
    const shared = Object.entries(THEME)
      .map(([key, color]) => [key.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`), color])
      .filter(([name]) => tokens.has(name));
    expect(shared.map(([name]) => name)).toEqual(['bg', 'ground', 'spot', 'accent', 'text', 'muted', 'panel', 'border']);
    for (const [name, color] of shared) expect([name, tokens.get(name)]).toEqual([name, color]);
  });
});
