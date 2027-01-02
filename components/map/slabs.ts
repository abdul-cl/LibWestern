import type { Color } from 'three';
import { type BuildingSummary, floorLabel, placeLabel } from '@/lib/map/buildings';
import { floorSlabs, SLAB_GAP } from '@/lib/map/geometry';
import { statusColor } from '@/lib/map/theme';
import { paintOf } from './look';

/** One floor of a study building, or all of a building with a single one. */
export interface Slab {
  key: string;
  /** Where its bottom is with the floors stacked flush, and how much higher with them apart (m). */
  y: number;
  rise: number;
  height: number;
  /** Its colour, roof and walls alike: the building's while the floors are together, its own once they are apart. */
  together: Color;
  apart: Color;
}

export const sameColours = (a: readonly Slab[], b: readonly Slab[]): boolean => a.length === b.length && a.every((s, i) => s.together === b[i].together && s.apart === b[i].apart);

/** The floor whose slab, or the gap above it, is at height `y` (m) while the floors are `explode` apart. */
export function floorAt(slabs: readonly Slab[], summary: BuildingSummary | undefined, explode: number, y: number): string | null {
  if (!summary?.floors.length) return null;
  if (!summary.multiFloor) return summary.floors[0].floor;
  return (slabs.findLast(s => s.y + s.rise * explode <= y) ?? slabs[0]).key;
}

/**
 * A study building `height` metres tall, bottom to top: a slab per floor. All of it has the colour of its label, until its floors
 * come apart and each shows that of its own seat chance. Until live data arrives, one block, as unknown as its label.
 */
export function slabsOf(height: number, summary: BuildingSummary | undefined): Slab[] {
  const together = paintOf(statusColor(summary ? placeLabel(summary) : 'Unknown'));
  if (!summary?.multiFloor) return [{ key: 'block', y: 0, rise: 0, height, together, apart: together }];
  const { floors } = summary;
  return floorSlabs(height, floors.length, 0).map(({ y, h }, i) => ({
    key: floors[i].floor,
    y,
    rise: i * SLAB_GAP,
    height: h,
    together,
    apart: paintOf(statusColor(floorLabel(floors[i]))),
  }));
}
