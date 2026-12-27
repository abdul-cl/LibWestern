import { type BuildingSummary, floorLabel, placeLabel } from '@/lib/map/buildings';
import { floorSlabs, SLAB_GAP } from '@/lib/map/geometry';
import { statusColor, THEME } from '@/lib/map/theme';
import { type Paint, paintOf } from './look';

/** Seam left between stacked floors so each still reads as its own slab when the stack is collapsed (m). */
const SEAM = 0.35;

/** One floor of a study building, or all of a building with a single one. */
export interface Slab {
  key: string;
  /** Where its bottom is with the floors stacked flush, and how much higher with them apart (m). */
  y: number;
  rise: number;
  height: number;
  top: Paint;
  wall: Paint;
}

/** The floor whose slab, or the gap above it, is at height `y` (m) while the floors are `explode` apart. */
export function floorAt(slabs: readonly Slab[], summary: BuildingSummary | undefined, explode: number, y: number): string | null {
  if (!summary?.floors.length) return null;
  if (!summary.multiFloor) return summary.floors[0].floor;
  return (slabs.findLast(s => s.y + s.rise * explode <= y) ?? slabs[0]).key;
}

/**
 * A study building `height` metres tall, bottom to top: a slab per floor in the colour of that floor's seat chance, under
 * a sand roof; or one sand block whose roof shows the chance. A closed building has no sand, so it never looks lit, and nor
 * has one that is kept for others. Until live data arrives, a plain sand block.
 */
export function slabsOf(height: number, summary: BuildingSummary | undefined): Slab[] {
  const sand = paintOf(THEME.spot);
  if (!summary) return [{ key: 'block', y: 0, rise: 0, height, top: sand, wall: sand }];
  const { floors, multiFloor } = summary;
  const label = placeLabel(summary);
  const chance = paintOf(statusColor(label));
  const board = label === 'Closed' || summary.keptFor ? chance : sand;
  if (!multiFloor) return [{ key: 'block', y: 0, rise: 0, height, top: chance, wall: board }];
  return floorSlabs(height, floors.length, 0).map(({ y, h }, i) => {
    const wall = paintOf(statusColor(floorLabel(floors[i])));
    const roof = i === floors.length - 1;
    return { key: floors[i].floor, y, rise: i * SLAB_GAP, height: roof ? h : Math.max(h - SEAM, h * 0.6), top: roof ? board : wall, wall };
  });
}
