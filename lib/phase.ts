import { ACADEMIC_CALENDAR, TERMS } from '@/data/calendar';
import { addDaysISO } from '@/lib/time';
import type { Phase, PhaseRange } from '@/lib/types';

/** Phase for an ISO date (YYYY-MM-DD): first matching range, else 'regular'. */
export function phaseAt(dateISO: string, cal: readonly PhaseRange[] = ACADEMIC_CALENDAR): Phase {
  for (const r of cal) {
    if (dateISO >= r.start && dateISO <= r.end) return r.phase;
  }
  return 'regular';
}

const monday = (dateISO: string): string => addDaysISO(dateISO, -((new Date(`${dateISO}T00:00:00Z`).getUTCDay() + 6) % 7));

/** Which week of classes a date (YYYY-MM-DD) is in, from 1, with weeks that run from Monday to Sunday. Undefined outside a term. */
export function weekOfClasses(dateISO: string, terms: readonly { first: string; last: string }[] = TERMS): number | undefined {
  const term = terms.find(t => dateISO >= t.first && dateISO <= t.last);
  return term && 1 + Math.round((Date.parse(monday(dateISO)) - Date.parse(monday(term.first))) / (7 * 86_400_000));
}

/** Short student-facing reason text; null when there is nothing to say. */
export const PHASE_LABEL: Record<Phase, string | null> = {
  'term-start': 'Start of term',
  regular: null,
  midterms: 'Midterm season',
  'reading-week': 'Reading week',
  'exam-eve': 'Just before exams',
  'final-exams': 'Exam season',
  'exams-end': 'Last days of exams',
  'holiday-closure': 'Holiday break',
  summer: 'Summer term',
};
