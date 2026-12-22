import { roomsDate } from '@/lib/map/panel';
import { addDaysISO, fromTorontoLocal, torontoParts } from '@/lib/time';

const DAY_MS = 86_400_000;
const pad = (n: number): string => String(n).padStart(2, '0');

/** `datetime-local` text (Toronto wall time) of an instant, to the minute. */
export function wallText(d: Date): string {
  const p = torontoParts(d);
  return `${p.dateISO}T${pad(Math.floor(p.minutes / 60))}:${pad(p.minutes % 60)}`;
}

/** The range the API accepts for `at`: the start of yesterday through now + 30 days (Toronto), as datetime-local values. */
export function atBounds(now: Date): { min: string; max: string } {
  return {
    min: `${addDaysISO(torontoParts(now).dateISO, -1)}T00:00`,
    max: wallText(new Date(now.getTime() + 30 * DAY_MS)),
  };
}

const dayFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' });

/** "Mon, Jan 4" for a YYYY-MM-DD date. */
export function formatDay(dateISO: string): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  return dayFormat.format(new Date(Date.UTC(y, m - 1, d)));
}

/** Title of the forecast section: "Best time today", or the picked Toronto day. */
export function bestTimeTitle(at: string | null): string {
  return at === null ? 'Best time today' : `Best time · ${formatDay(roomsDate(at))}`;
}

const ZONE_SUFFIX = /(Z|[+-]\d{2}:?\d{2})$/i;

/** The instant an `at` string names: an instant as written, else Toronto wall time. Null when it is not a time. */
export function parseAtText(at: string): Date | null {
  try {
    const d = ZONE_SUFFIX.test(at) ? new Date(at) : fromTorontoLocal(at);
    return Number.isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

/** The instant the map shows: the picked time, else `now`. */
export function viewedAt(at: string | null, now: Date): Date {
  return (at === null ? null : parseAtText(at)) ?? now;
}

/** An `at` as the date field's value, "" when there is no time to show. */
export function wallValue(at: string | null): string {
  const d = at === null ? null : parseAtText(at);
  return d ? wallText(d) : '';
}

export type TypedTime = 'ok' | 'empty' | 'typing' | 'outside';

/** What to make of the date field's value while it is edited. A year being typed reads 0002, 0020, 0202 on the way. */
export function typedTime(value: string, bounds: { min: string; max: string }): TypedTime {
  if (value === '') return 'empty';
  if (value.startsWith('0')) return 'typing';
  return /^\d{4}-/.test(value) && value >= bounds.min && value <= bounds.max ? 'ok' : 'outside';
}
