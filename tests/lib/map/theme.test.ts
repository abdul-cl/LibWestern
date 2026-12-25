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
      Closed: '#6b6157',
      Unknown: '#8a8072',
    });
  });

  test('palette equals the spec', () => {
    expect(THEME).toEqual({
      bg: '#12100d',
      ground: '#1a1612',
      campusGround: '#2b2219',
      road: '#3b3127',
      path: '#342b21',
      grass: '#1e261b',
      water: '#172227',
      building: '#2b241d',
      buildingEdge: '#3d342a',
      contextBuilding: '#1d1813',
      spot: '#cbb49a',
      spotHover: '#e8c9a0',
      accent: '#d4a373',
      text: '#efe6d8',
      muted: '#a89a86',
      panel: '#1b1713',
      border: '#3a3128',
    });
  });
});
