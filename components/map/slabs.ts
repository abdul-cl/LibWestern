import type { Color } from 'three';
import { type BuildingSummary, floorLabel, type FloorSummary, placeLabel } from '@/lib/map/buildings';
import { floorSlabs, SLAB_GAP } from '@/lib/map/geometry';
import { statusColor } from '@/lib/map/theme';
import { paintOf, shadeOf } from './look';

/** One floor of a study building, or all of a building with a single one. */
export interface Slab {
  key: string;
  /** Where its bottom is with the floors stacked flush, and how much higher with them apart (m). */
  y: number;
  rise: number;
  height: number;
  /** Its own colour, which its walls always have, and its roof once the floors are apart. */
  own: Color;
  /** That of its roof while they are together (see roofOf). */
  above: Color;
}

export const sameColours = (a: readonly Slab[], b: readonly Slab[]): boolean => a.length === b.length && a.every((s, i) => s.own === b[i].own && s.above === b[i].above);

/** The floor whose slab, or the gap above it, is at height `y` (m) while the floors are `explode` apart. */
export function floorAt(slabs: readonly Slab[], summary: BuildingSummary | undefined, explode: number, y: number): string | null {
  if (!summary?.floors.length) return null;
  if (!summary.multiFloor) return summary.floors[0].floor;
  return (slabs.findLast(s => s.y + s.rise * explode <= y) ?? slabs[0]).key;
}

/** The colour of a floor's own seat chance. One that isn't for the person looking is a dark shade of the rest of its building. */
function ownOf(floor: FloorSummary, building: BuildingSummary): Color {
  const label = floorLabel(floor);
  return floor.keptFor && !building.keptFor && label !== 'Closed' ? shadeOf(statusColor(placeLabel(building))) : paintOf(statusColor(label));
}

/**
 * The colour of a building's roof: that of its top floor, so that the two go together. A floor that is closed or not for the person
 * looking has no seat chance to show, so then it is that of the next one down which has. Without any, that of the label.
 */
function roofOf(building: BuildingSummary): Color {
  const top = building.floors.findLast(floor => !floor.keptFor && !['Closed', 'Unknown'].includes(floorLabel(floor)));
  return paintOf(statusColor(top ? floorLabel(top) : placeLabel(building)));
}

/**
 * A study building `height` metres tall, bottom to top: a slab per floor, each in its own colour, under a roof that goes with them.
 * Until live data arrives, one block, as unknown as its label.
 */
export function slabsOf(height: number, summary: BuildingSummary | undefined): Slab[] {
  if (!summary?.multiFloor) {
    const label = paintOf(statusColor(summary ? placeLabel(summary) : 'Unknown'));
    return [{ key: 'block', y: 0, rise: 0, height, own: label, above: label }];
  }
  const { floors } = summary;
  return floorSlabs(height, floors.length, 0).map(({ y, h }, i) => {
    const own = ownOf(floors[i], summary);
    return { key: floors[i].floor, y, rise: i * SLAB_GAP, height: h, own, above: i === floors.length - 1 ? roofOf(summary) : own };
  });
}
