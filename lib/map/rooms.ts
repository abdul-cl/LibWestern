import type { RoomStatus } from '@/lib/libcal/grid';
import { formatTime } from '@/lib/map/panel';

export interface RoomAt {
  free: boolean;
  /** ISO end of the free block we are in. */
  until: string | null;
  /** ISO start of the next free block, when not free. */
  next: string | null;
}

/** A room's status at `at`, from its free blocks (start <= at < end), not from the API's own "now". */
export function roomStatusAt(room: RoomStatus, at: Date): RoomAt {
  const t = at.getTime();
  let next: string | null = null;
  let nextMs = Infinity;
  for (const b of room.freeBlocks) {
    const start = Date.parse(b.start);
    const end = Date.parse(b.end);
    if (start <= t && t < end) return { free: true, until: b.end, next: null };
    if (start > t && start < nextMs) {
      nextMs = start;
      next = b.start;
    }
  }
  return { free: false, until: null, next };
}

/** "3 of 12 free" (or "... free at 3:00 PM" when a time is picked), counted over the fetched list. */
export function roomsHint(rooms: readonly RoomStatus[], at: Date, picked: boolean): string {
  const free = rooms.filter(r => roomStatusAt(r, at).free).length;
  const base = `${free} of ${rooms.length} free`;
  return picked ? `${base} at ${formatTime(at.toISOString())}` : base;
}

const torontoDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' });

/**
 * The booking site stops listing slots once they pass, so a time earlier today has no real status.
 * False when `at` is more than 5 minutes before `now` on the same Toronto date; yesterday is rejected by the API instead.
 */
export function roomTimesAvailable(at: Date, now: Date): boolean {
  if (at.getTime() >= now.getTime() - 5 * 60_000) return true;
  return torontoDay.format(at) !== torontoDay.format(now);
}
