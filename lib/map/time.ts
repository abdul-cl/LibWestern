import { roomsDate } from '@/lib/map/panel';
import { addDaysISO, fromTorontoLocal, torontoParts } from '@/lib/time';

const DAY_MS = 86_400_000;
const pad = (n: number): string => String(n).padStart(2, '0');

/** `datetime-local` text (Toronto wall time) of an instant, to the minute. */
function wallText(d: Date): string {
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

/** The instant the map shows: the picked Toronto wall time (or instant), else `now`. */
export function viewedAt(at: string | null, now: Date): Date {
  if (at === null) return now;
  try {
    const d = /(Z|[+-]\d{2}:?\d{2})$/i.test(at) ? new Date(at) : fromTorontoLocal(at);
    return Number.isNaN(d.getTime()) ? now : d;
  } catch {
    return now;
  }
}
