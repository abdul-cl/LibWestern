import type { DayType } from './types';

const ZONE = 'America/Toronto';

export interface TorontoParts {
  dateISO: string;
  dow: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** Minutes since local midnight. */
  minutes: number;
  /** floor(minutes / 30), 0-47. */
  halfHour: number;
}

const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

function wallClock(d: Date): { y: number; mo: number; day: number; h: number; mi: number; s: number } {
  const get: Record<string, number> = {};
  for (const p of formatter.formatToParts(d)) {
    if (p.type !== 'literal') get[p.type] = Number(p.value);
  }
  return { y: get.year, mo: get.month, day: get.day, h: get.hour % 24, mi: get.minute, s: get.second };
}

const pad = (n: number, w = 2): string => String(n).padStart(w, '0');

export function torontoParts(d: Date): TorontoParts {
  const w = wallClock(d);
  const minutes = w.h * 60 + w.mi;
  const dow = new Date(Date.UTC(w.y, w.mo - 1, w.day)).getUTCDay() as TorontoParts['dow'];
  return {
    dateISO: `${pad(w.y, 4)}-${pad(w.mo)}-${pad(w.day)}`,
    dow,
    minutes,
    halfHour: Math.floor(minutes / 30),
  };
}

/** Offset (ms) of Toronto wall time from UTC at the given instant. */
function offsetMs(d: Date): number {
  const w = wallClock(d);
  const asUTC = Date.UTC(w.y, w.mo - 1, w.day, w.h, w.mi, w.s);
  return asUTC - Math.floor(d.getTime() / 1000) * 1000;
}

const LOCAL_RE = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/;

/** Interpret "YYYY-MM-DD HH:MM[:SS]" or "YYYY-MM-DDTHH:MM" as Toronto wall time. */
export function fromTorontoLocal(s: string): Date {
  const m = LOCAL_RE.exec(s);
  if (!m) throw new Error(`Invalid Toronto local time: ${s}`);
  const [y, mo, day, h, mi, sec] = m.slice(1).map((x) => (x === undefined ? 0 : Number(x)));
  const naive = Date.UTC(y, mo - 1, day, h, mi, sec);
  // Guess with the offset at the naive instant, then correct with the offset at the guess.
  let t = naive - offsetMs(new Date(naive));
  t = naive - offsetMs(new Date(t));
  return new Date(t);
}

export function addDaysISO(dateISO: string, n: number): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${pad(t.getUTCFullYear(), 4)}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

export function dayTypeOf(parts: TorontoParts, holidays: readonly string[]): DayType {
  if (holidays.includes(parts.dateISO)) return 'sunday';
  if (parts.dow === 0) return 'sunday';
  if (parts.dow === 6) return 'saturday';
  if (parts.dow === 5) return 'friday';
  return 'weekday';
}
