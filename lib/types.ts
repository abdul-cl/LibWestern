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
