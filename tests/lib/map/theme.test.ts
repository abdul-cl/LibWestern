import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { STATUS_COLORS, THEME, statusColor } from '@/lib/map/theme';
import type { Label } from '@/lib/types';

const LABELS: Label[] = ['Lots of space', 'Filling up', 'Tight', 'Very unlikely', 'Closed', 'Unknown'];

describe('theme', () => {
  test('every label has a colour', () => {
    for (const l of LABELS) expect(statusColor(l)).toMatch(/^#[0-9a-f]{6}$/);
    expect(Object.keys(STATUS_COLORS).sort()).toEqual([...LABELS].sort());
  });

  test('status colours match the spec', () => {
    expect(STATUS_COLORS).toEqual({
      'Lots of space': '#9cbf8e',
      'Filling up': '#e0b25c',
      Tight: '#d9895b',
      'Very unlikely': '#c4625a',
      Closed: '#746a5f',
      Unknown: '#8a8072',
    });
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
