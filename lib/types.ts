// Pure shared type declarations. Must import nothing.

export type DayType = 'weekday' | 'friday' | 'saturday' | 'sunday';

export type Phase =
  | 'term-start'
  | 'regular'
  | 'midterms'
  | 'reading-week'
  | 'exam-eve'
  | 'final-exams'
  | 'holiday-closure'
  | 'summer';

/** Inclusive ISO date range (YYYY-MM-DD) in which a phase applies. */
export interface PhaseRange {
  phase: Phase;
  start: string;
  end: string;
}

/** A span of open time on one day. "HH:MM" 24h. `to <= from` means it ends the next day; "00:00" to "24:00" is all day. */
export interface Interval {
  from: string;
  to: string;
}

/** Intervals when open, null when closed, 'unknown' when hours could not be determined. */
export type DayHours = Interval[] | null | 'unknown';

/** Where a building's hours come from. */
export type HoursRef = { source: 'libcal'; lid: number } | { source: 'static'; scheduleId: string };
