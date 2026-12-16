import { ACADEMIC_CALENDAR } from '@/data/calendar';
import type { Phase, PhaseRange } from '@/lib/types';

/** Phase for an ISO date (YYYY-MM-DD): first matching range, else 'regular'. */
export function phaseAt(dateISO: string, cal: readonly PhaseRange[] = ACADEMIC_CALENDAR): Phase {
  for (const r of cal) {
    if (dateISO >= r.start && dateISO <= r.end) return r.phase;
  }
  return 'regular';
}

/** Short student-facing reason text; null when there is nothing to say. */
export const PHASE_LABEL: Record<Phase, string | null> = {
  'term-start': 'Start of term',
  regular: null,
  midterms: 'Midterm season',
  'reading-week': 'Reading week',
  'exam-eve': 'Just before exams',
  'final-exams': 'Exam season',
  'holiday-closure': 'Holiday break',
  summer: 'Summer term',
};
