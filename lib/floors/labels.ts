// The labels on a floor plan: what they name, where they go, and which matter most. Pure.
import { centroid } from '@/lib/map/geo';
import { areaKey, type FloorNow, type FloorRoom, roomKey } from './now';
import { areaExtent, areaSeats, labelAt } from './plan';
import type { PlanArea, XY } from './types';

export type PlanLabel = {
  key: string;
  at: XY;
  /** Half its place's width and depth on the plan (m), if its label is to stay within that. */
  half?: XY;
  /** Higher ones choose their place first (see tags.ts). */
  rank: number;
} & ({ kind: 'area'; area: PlanArea } | { kind: 'room'; room: FloorRoom } | { kind: 'place'; text: string });

/** Rooms to book come first (their labels are small, and theirs alone), then the parts with seats, then where to come in, then the rest. */
const RANK = { room: 1e6, area: 1e4, mark: 5e3 };

/** Twice a ring's area: larger blocks keep their name before smaller ones. */
const spreadOf = (ring: readonly XY[]): number => Math.abs(ring.reduce((sum, [x, y], i) => sum + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y, 0));

/** Everything on the plan that has a name. Of the parts with seats, the best chance comes first, and of equals the one with more seats. */
export function planLabels({ plan, chances, rooms }: FloorNow): PlanLabel[] {
  return [
    ...plan.areas.map(
      (area): PlanLabel => ({ kind: 'area', key: areaKey(area.id), at: labelAt(area), half: areaExtent(area), rank: RANK.area + Math.round((chances.get(area.id) ?? 0) * 100) * 1000 + areaSeats(area), area }),
    ),
    ...rooms.flatMap((room): PlanLabel[] => {
      const ring = plan.rooms.find(r => r.eid === room.eid)?.ring;
      return ring ? [{ kind: 'room', key: roomKey(room.eid), at: centroid(ring), rank: RANK.room, room }] : [];
    }),
    ...(plan.marks ?? []).map(({ at, label }, i): PlanLabel => ({ kind: 'place', key: `mark/${i}`, at, rank: RANK.mark, text: label })),
    ...plan.blocks.flatMap(({ ring, label }, i): PlanLabel[] => (label ? [{ kind: 'place', key: `block/${i}`, at: centroid(ring), rank: Math.min(RANK.mark - 1, spreadOf(ring)), text: label }] : [])),
  ];
}
