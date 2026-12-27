import { addDaysISO, fromTorontoLocal, torontoParts } from './time';
import type { DayHours, Interval } from './types';

export interface OpenState {
  /** false when the hours for this day could not be determined. */
  known: boolean;
  open: boolean;
  /** Next opening instant (when closed) within LOOKAHEAD_DAYS. */
  opensAt?: Date;
  /** End of the current open stretch (when open), within LOOKAHEAD_DAYS. */
  closesAt?: Date;
}

export type HoursLookup = (dateISO: string) => DayHours;

export interface StaticSchedule {
  id: string;
  weekly: Record<0 | 1 | 2 | 3 | 4 | 5 | 6, Interval[] | null>;
  /** Per-date exceptions (YYYY-MM-DD, Toronto), e.g. holiday closures. */
  overrides?: Record<string, Interval[] | null>;
  /** True when the hours are a best guess (no published source); estimates are then reported with low hours confidence. */
  approximate?: boolean;
}

/** Hours that come from a hand-written weekly schedule. */
export function staticLookup(s: StaticSchedule): HoursLookup {
  return dateISO => {
    const override = s.overrides?.[dateISO];
    if (override !== undefined) return override;
    // Noon avoids any DST edge when deriving the Toronto weekday of a calendar date.
    return s.weekly[torontoParts(fromTorontoLocal(`${dateISO} 12:00`)).dow];
  };
}

/** Wall time on a Toronto date. "24:00" is midnight at the end of that date. */
function wallInstant(dateISO: string, hhmm: string): Date {
  if (hhmm === '24:00') return fromTorontoLocal(`${addDaysISO(dateISO, 1)} 00:00`);
  return fromTorontoLocal(`${dateISO} ${hhmm}`);
}

interface Span {
  start: Date;
  end: Date;
}

function spansFor(dateISO: string, hours: DayHours): Span[] {
  if (hours === null || hours === 'unknown') return [];
  return hours.map(iv => {
    const start = wallInstant(dateISO, iv.from);
    // to <= from: the interval ends on the following day.
    const endDate = iv.to <= iv.from ? addDaysISO(dateISO, 1) : dateISO;
    return { start, end: wallInstant(endDate, iv.to) };
  });
}

/** Long enough to see past the winter break. */
const LOOKAHEAD_DAYS = 14;

/**
 * Is it open at `at`? Includes the previous day's intervals that run past
 * midnight, and looks up to LOOKAHEAD_DAYS ahead for the next opening or closing.
 */
export function openState(lookup: HoursLookup, at: Date): OpenState {
  const todayISO = torontoParts(at).dateISO;
  const spans: Span[] = [];
  for (let n = -1; n <= LOOKAHEAD_DAYS; n++) {
    const d = addDaysISO(todayISO, n);
    spans.push(...spansFor(d, lookup(d)));
  }
  spans.sort((a, b) => a.start.getTime() - b.start.getTime());

  const t = at.getTime();
  const current = spans.find(s => s.start.getTime() <= t && t < s.end.getTime());
  if (current) {
    // Merge back-to-back spans (e.g. consecutive all-day entries) into one stretch.
    let end = current.end.getTime();
    for (const s of spans) {
      if (s.start.getTime() <= end && s.end.getTime() > end) end = s.end.getTime();
    }
    // Still open at the end of the last day looked at: when it closes, if it ever does, is not known.
    const seen = wallInstant(addDaysISO(todayISO, LOOKAHEAD_DAYS), '24:00').getTime();
    return end < seen ? { known: true, open: true, closesAt: new Date(end) } : { known: true, open: true };
  }

  if (lookup(todayISO) === 'unknown') return { known: false, open: false };

  const next = spans.find(s => s.start.getTime() > t);
  return next ? { known: true, open: false, opensAt: next.start } : { known: true, open: false };
}
