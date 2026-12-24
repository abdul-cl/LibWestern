import type { Label } from '@/lib/types';

/** Warm dark palette. Those the stylesheets use are repeated in app/styles/tokens.css. */
export const THEME = {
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
} as const;

export const STATUS_COLORS: Record<Label, string> = {
  'Lots of space': '#9cbf8e',
  'Filling up': '#e0b25c',
  Tight: '#d9895b',
  'Very unlikely': '#c4625a',
  Closed: '#746a5f',
  Unknown: '#8a8072',
};

export function statusColor(label: Label): string {
  return STATUS_COLORS[label];
}
