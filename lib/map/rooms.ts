import type { RoomStatus } from '@/lib/libcal/grid';
import { formatTime } from '@/lib/map/panel';
import { ROOM_WINDOW_DAYS } from '@/lib/roomWindow';
import { addDaysISO, torontoParts } from '@/lib/time';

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

export interface RoomLine {
  room: RoomStatus;
  /** ISO: when a free room stops being free, or when a taken one comes free. */
  time: string;
}

export interface RoomsAt {
  /** Free at the time asked about, the ones that stay free longest first. */
  free: RoomLine[];
  /** Taken then but free later that day, soonest first. */
  later: RoomLine[];
  /** How many have nothing free for the rest of that day. */
  booked: number;
}

/** Sorts rooms into free, free later and booked, as they stand at `at`. */
export function arrangeRooms(rooms: readonly RoomStatus[], at: Date): RoomsAt {
  const free: RoomLine[] = [];
  const later: RoomLine[] = [];
  let booked = 0;
  for (const room of rooms) {
    const { until, next } = roomStatusAt(room, at);
    if (until !== null) free.push({ room, time: until });
    else if (next !== null) later.push({ room, time: next });
    else booked++;
  }
  free.sort((a, b) => Date.parse(b.time) - Date.parse(a.time));
  later.sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
  return { free, later, booked };
}

const PAST_GRACE_MS = 5 * 60_000;

/**
 * Whether room times can be known for `at`. The booking site drops slots as they pass, so an earlier time has none, and
 * we only ask for ROOM_WINDOW_DAYS ahead.
 */
export function roomTimesAt(at: Date, now: Date): 'known' | 'past' | 'far' {
  if (at.getTime() < now.getTime() - PAST_GRACE_MS) return 'past';
  return torontoParts(at).dateISO > addDaysISO(torontoParts(now).dateISO, ROOM_WINDOW_DAYS) ? 'far' : 'known';
}
