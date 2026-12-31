import type { RoomStatus } from '@/lib/libcal/grid';
import { formatTime } from '@/lib/map/panel';
import { ROOM_WINDOW_DAYS } from '@/lib/roomWindow';
import { addDaysISO, torontoParts } from '@/lib/time';
import type { Estimate } from '@/lib/types';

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

/** "3 of 12 free" (or "... free at 3 PM" when a time is picked), counted over the rooms listed that day. */
export function roomsHint(rooms: readonly RoomStatus[], at: Date, picked: boolean): string {
  const listed = rooms.filter(r => !r.unlisted);
  const free = listed.filter(r => roomStatusAt(r, at).free).length;
  const base = `${free} of ${listed.length} free`;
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
    else if (!room.unlisted) booked++;
  }
  free.sort((a, b) => Date.parse(b.time) - Date.parse(a.time));
  later.sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
  return { free, later, booked };
}

const PAST_GRACE_MS = 5 * 60_000;

/** Whether there are room times for a moment, or why not. closed: the library is, for all of the rest of that day. */
export type RoomTimes = 'known' | 'past' | 'far' | 'closed';

/**
 * Whether room times can be known for `at`. The booking site drops slots as they pass, so an earlier time has none, and
 * we only ask for ROOM_WINDOW_DAYS ahead.
 */
export function roomTimesAt(at: Date, now: Date): RoomTimes {
  if (at.getTime() < now.getTime() - PAST_GRACE_MS) return 'past';
  return torontoParts(at).dateISO > addDaysISO(torontoParts(now).dateISO, ROOM_WINDOW_DAYS) ? 'far' : 'known';
}

/**
 * The same for a day whose rooms are here: none of them may have a time, because their library is closed or because the
 * booking site has yet to open that day. `library` is its state at `at`, and when it next opens.
 */
export function roomTimesOf(rooms: readonly RoomStatus[], library: Pick<Estimate, 'status' | 'opensAt'>, at: Date): RoomTimes {
  if (rooms.length === 0 || rooms.some(r => r.freeBlocks.length > 0)) return 'known';
  const opensToday = library.opensAt !== undefined && torontoParts(new Date(library.opensAt)).dateISO === torontoParts(at).dateISO;
  if (library.status === 'closed' && !opensToday) return 'closed';
  return rooms.every(r => r.unlisted) ? 'far' : 'known';
}
