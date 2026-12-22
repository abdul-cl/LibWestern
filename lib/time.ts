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

const LOCAL_RE = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?$/;

const DAY_MS = 86_400_000;

/** False for a well-formed YYYY-MM-DD that names no day, such as 30 February. */
export function isRealDate(dateISO: string): boolean {
  return addDaysISO(dateISO, 0) === dateISO;
}

/**
 * Interpret "YYYY-MM-DD HH:MM[:SS[.fff]]" (space or "T") as Toronto wall time. On clock-change days
 * a repeated time means its first occurrence, and a skipped one moves forward by the gap.
 */
export function fromTorontoLocal(s: string): Date {
  const m = LOCAL_RE.exec(s);
  if (!m || !isRealDate(`${m[1]}-${m[2]}-${m[3]}`)) throw new Error(`Invalid Toronto local time: ${s}`);
  const [y, mo, day, h, mi, sec] = m.slice(1, 7).map((x) => (x === undefined ? 0 : Number(x)));
  const ms = m[7] === undefined ? 0 : Math.floor(Number(`0.${m[7]}`) * 1000);
  const naive = Date.UTC(y, mo - 1, day, h, mi, sec, ms);
  // The offsets a day either side are the only two this wall time can have.
  const before = offsetMs(new Date(naive - DAY_MS));
  const after = offsetMs(new Date(naive + DAY_MS));
  if (before === after) return new Date(naive - before);
  const real = [before, after]
    .map((offset) => ({ offset, t: naive - offset }))
    .filter(({ offset, t }) => offsetMs(new Date(t)) === offset)
    .map(({ t }) => t);
  return new Date(real.length > 0 ? Math.min(...real) : naive - before);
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
