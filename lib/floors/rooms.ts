// How the bookable rooms on a floor plan stand at a given time. Pure.
import type { RoomStatus } from '@/lib/libcal/grid';
import { formatTime } from '@/lib/map/panel';
import { roomStatusAt } from '@/lib/map/rooms';

/** free: can be booked now. soon: taken, but free within the hour. busy: taken for longer. closed: its library is. unknown: no live times, or none yet. */
export type RoomState = 'free' | 'soon' | 'busy' | 'closed' | 'unknown';

const SOON_MS = 60 * 60_000;

export interface RoomNow {
  state: RoomState;
  /** ISO: when a free room stops being free, or when another one is free. Null: not that day, or not known. */
  time: string | null;
}

export function roomNow(room: RoomStatus | undefined, at: Date): RoomNow {
  if (!room || room.unlisted) return { state: 'unknown', time: null };
  const { free, until, next } = roomStatusAt(room, at);
  if (free) return { state: 'free', time: until };
  const soon = next !== null && Date.parse(next) - at.getTime() <= SOON_MS;
  return { state: soon ? 'soon' : 'busy', time: next };
}

/** A room while its library is closed. */
export function closedRoom(room: RoomStatus | undefined, at: Date): RoomNow {
  return { state: 'closed', time: room ? roomStatusAt(room, at).next : null };
}

/** "Free until 3:30 PM", "Free from 2:30 PM", "Booked until 5 PM", "Booked for the rest of the day", "Closed"; null without live times. */
export function roomWords({ state, time }: RoomNow): string | null {
  if (state === 'unknown') return null;
  if (time === null) return state === 'closed' ? 'Closed' : 'Booked for the rest of the day';
  if (state === 'free') return `Free until ${formatTime(time)}`;
  return `${state === 'busy' ? 'Booked until' : 'Free from'} ${formatTime(time)}`;
}

/** What each colour stands for, in the key. The other states have none. */
export const ROOM_KEY: readonly (readonly [RoomState, string])[] = [
  ['free', 'Free to book'],
  ['soon', 'Free within the hour'],
  ['busy', 'Booked'],
];
