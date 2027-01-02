// What the numbers on a floor look like. Pure.
import { STATUS_COLORS, THEME } from '@/lib/map/theme';
import type { RoomState } from './rooms';

/**
 * The colours of the heat map, from no chance to a sure one. They get lighter all the way, so the order also reads without
 * telling red from green, and stay clear of the campus map's four status colours, which stand for whole ranges.
 */
export const HEAT_STOPS: readonly (readonly [chance: number, color: string])[] = [
  [0, '#943837'],
  [0.15, '#b14c3c'],
  [0.5, '#cc7939'],
  [0.85, '#d4b253'],
  [1, '#bbe08d'],
];

/** A bookable room's block: green to book now, orange when that is soon, red when it isn't. */
export const ROOM_COLORS: Record<RoomState, string> = { free: '#5bb283', soon: '#d78903', busy: '#b94548', closed: STATUS_COLORS.Closed, unknown: THEME.spot };

type Rgb = [number, number, number];

const rgbOf = (hex: string): Rgb => [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16)) as Rgb;

/** The colour (0-255 each) of a chance between 0 and 1. */
export function heatRgb(chance: number): Rgb {
  const c = Math.min(1, Math.max(0, chance));
  const i = Math.max(1, HEAT_STOPS.findIndex(([at]) => at >= c));
  const [[from, a], [to, b]] = [HEAT_STOPS[i - 1], HEAT_STOPS[i]];
  const t = (c - from) / (to - from);
  const [x, y] = [rgbOf(a), rgbOf(b)];
  return x.map((v, k) => Math.round(v + (y[k] - v) * t)) as Rgb;
}

export const heatColor = (chance: number): string => `rgb(${heatRgb(chance).join(' ')})`;

/** The whole scale, for its key. */
export const HEAT_GRADIENT = `linear-gradient(to right, ${HEAT_STOPS.map(([at, color]) => `${color} ${at * 100}%`).join(', ')})`;
