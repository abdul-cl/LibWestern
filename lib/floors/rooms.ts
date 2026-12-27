// How the bookable rooms on a floor plan stand at a given time. Pure.
import type { RoomStatus } from '@/lib/libcal/grid';
import { formatTime } from '@/lib/map/panel';
import { roomStatusAt } from '@/lib/map/rooms';

/** free: can be booked now. soon: taken, but free within the hour. busy: taken for longer. unknown: no live times. */
export type RoomState = 'free' | 'soon' | 'busy' | 'unknown';

const SOON_MS = 60 * 60_000;

export interface RoomNow {
  state: RoomState;
  /** ISO: when a free room stops being free, or when a taken one is free again. Null: not that day, or not known. */
  time: string | null;
}

export function roomNow(room: RoomStatus | undefined, at: Date): RoomNow {
  if (!room) return { state: 'unknown', time: null };
  const { free, until, next } = roomStatusAt(room, at);
  if (free) return { state: 'free', time: until };
  const soon = next !== null && Date.parse(next) - at.getTime() <= SOON_MS;
  return { state: soon ? 'soon' : 'busy', time: next };
}

/** "Free until 3:30 PM", "Free from 2:30 PM", "Booked until 5 PM", "Booked for the rest of the day", "No live times". */
export function roomWords({ state, time }: RoomNow): string {
  if (state === 'unknown') return 'No live times';
  if (time === null) return 'Booked for the rest of the day';
  if (state === 'free') return `Free until ${formatTime(time)}`;
  return `${state === 'soon' ? 'Free from' : 'Booked until'} ${formatTime(time)}`;
}

/** What each colour stands for, in the key. */
export const ROOM_KEY: readonly (readonly [RoomState, string])[] = [
  ['free', 'Free to book'],
  ['soon', 'Free within the hour'],
  ['busy', 'Booked'],
];
