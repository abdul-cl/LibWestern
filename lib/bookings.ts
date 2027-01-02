// What rooms are booked for, by Western's room calendar: classes in a lecture hall, and events that take over an atrium. Pure.
import { BOOKED_TERMS, type BookedTerm } from '@/data/bookings';
import { HOLIDAYS } from '@/data/calendar';
import type { HoursLookup } from '@/lib/hours';
import { addDaysISO, fromTorontoLocal, torontoParts } from '@/lib/time';
import type { Interval } from '@/lib/types';

const DAY = 24 * 60;
const minutesOf = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
const wall = (minutes: number): string => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** What a room is booked for on a Toronto date. Undefined when that isn't known: outside the terms we have, or for a place nobody books. */
export function bookingsOn(spotId: string, dateISO: string, terms: readonly BookedTerm[] = BOOKED_TERMS): readonly Interval[] | undefined {
  const term = terms.find(x => dateISO >= x.first && dateISO <= x.last);
  const room = term?.rooms[spotId];
  if (!term || !room) return undefined;
  const own = room.days?.[dateISO];
  if (own) return own;
  const off = HOLIDAYS.includes(dateISO) || term.breaks.some(b => dateISO >= b.start && dateISO <= b.end);
  return off ? [] : (room.weekly[new Date(`${dateISO}T00:00:00Z`).getUTCDay() as keyof typeof room.weekly] ?? []);
}

export interface RoomState {
  booked: boolean;
  /** When the booking ends, or the next one that day begins. Null when there is no other that day. */
  until: Date | null;
}

/** What a room has on at `t`, where that is known. */
export function bookedAt(spotId: string, t: Date, terms?: readonly BookedTerm[]): RoomState | undefined {
  const { dateISO, minutes } = torontoParts(t);
  const today = bookingsOn(spotId, dateISO, terms);
  if (!today) return undefined;
  const on = today.find(b => minutesOf(b.from) <= minutes && minutes < minutesOf(b.to));
  const next = today.find(b => minutesOf(b.from) > minutes);
  let day = dateISO;
  let change = on?.to ?? next?.from;
  // A booking that runs over midnight is one for each day.
  while (on && change === '24:00') {
    day = addDaysISO(day, 1);
    change = bookingsOn(spotId, day, terms)?.find(b => b.from === '00:00')?.to ?? '00:00';
  }
  return { booked: on !== undefined, until: change === undefined ? null : fromTorontoLocal(`${day} ${change}`) };
}

/** A place's hours without the times it is booked. For places that close before midnight. */
export function lessBookings(hours: HoursLookup, spotId: string, terms?: readonly BookedTerm[]): HoursLookup {
  return dateISO => {
    const open = hours(dateISO);
    const booked = bookingsOn(spotId, dateISO, terms);
    if (!booked?.length || open === null || open === 'unknown') return open;
    return booked.reduce<Interval[]>(
      (left, b) =>
        left.flatMap(({ from, to }) => {
          const [start, end, out, back] = [minutesOf(from), minutesOf(to), minutesOf(b.from), minutesOf(b.to)];
          if (back <= start || out >= end) return [{ from, to }];
          return [[start, out], [back, Math.min(end, DAY)]].filter(([a, z]) => z > a).map(([a, z]) => ({ from: wall(a), to: wall(z) }));
        }),
      open,
    );
  };
}
