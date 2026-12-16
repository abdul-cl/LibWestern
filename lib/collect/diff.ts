import type { SlotChange } from '@/db/store';
import type { GridSlot } from '@/lib/libcal/grid';
import { fromTorontoLocal } from '@/lib/time';

export function slotKey(eid: number, slotStart: Date): string {
  return `${eid}|${slotStart.toISOString()}`;
}

/** Slots whose key is new or whose `booked` differs from the previous status. */
export function diffSlots(
  prev: Map<string, boolean>,
  slots: GridSlot[],
  lid: number,
  capturedAt: Date,
): SlotChange[] {
  const changes: SlotChange[] = [];
  for (const s of slots) {
    const slotStart = fromTorontoLocal(s.start);
    const before = prev.get(slotKey(s.itemId, slotStart));
    if (before === undefined || before !== s.booked) {
      changes.push({ capturedAt, lid, eid: s.itemId, slotStart, booked: s.booked });
    }
  }
  return changes;
}
