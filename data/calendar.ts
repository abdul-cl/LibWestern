import type { PhaseRange } from '@/lib/types';

// Western University 2026-27 phase calendar (inclusive ISO dates, America/Toronto days).
// Sources:
//   https://uwo.ca/philosophy/undergraduate/important%20dates.html (Western departmental key dates, 2026-27)
//   Authoritative: Western Academic Calendar "Sessional Dates" https://www.westerncalendar.uwo.ca
// Published: classes begin 2026-09-09; fall reading week Oct 10-18; classes end Dec 9; study day Dec 10;
// exams Dec 11-22; classes resume Jan 4; winter reading week Feb 13-21; classes end Apr 9;
// study days Apr 10-11; exams Apr 12-30.
// APPROXIMATE (not published, chosen by us): midterm windows, term-start length (2 weeks),
// exam-eve (5 days before exams, includes study days), summer start.
export const ACADEMIC_CALENDAR: readonly PhaseRange[] = [
  { phase: 'regular', start: '2026-09-01', end: '2026-09-08' }, // pre-term, orientation
  { phase: 'term-start', start: '2026-09-09', end: '2026-09-22' },
  { phase: 'regular', start: '2026-09-23', end: '2026-10-09' },
  { phase: 'reading-week', start: '2026-10-10', end: '2026-10-18' },
  { phase: 'midterms', start: '2026-10-19', end: '2026-10-30' }, // approximate
  { phase: 'regular', start: '2026-10-31', end: '2026-12-05' },
  { phase: 'exam-eve', start: '2026-12-06', end: '2026-12-10' },
  { phase: 'final-exams', start: '2026-12-11', end: '2026-12-22' },
  { phase: 'holiday-closure', start: '2026-12-23', end: '2027-01-03' }, // Western's winter break (see data/hours.ts); each library's closures come from the hours feed
  { phase: 'term-start', start: '2027-01-04', end: '2027-01-17' },
  { phase: 'regular', start: '2027-01-18', end: '2027-02-12' },
  { phase: 'reading-week', start: '2027-02-13', end: '2027-02-21' },
  { phase: 'midterms', start: '2027-02-22', end: '2027-03-05' }, // approximate
  { phase: 'regular', start: '2027-03-06', end: '2027-04-06' },
  { phase: 'exam-eve', start: '2027-04-07', end: '2027-04-11' },
  { phase: 'final-exams', start: '2027-04-12', end: '2027-04-30' },
  { phase: 'summer', start: '2027-05-01', end: '2027-08-31' }, // approximate
];

// Holidays when Western is closed or has no classes (Ontario statutory + Western closures).
// Sources: https://www.ontario.ca/document/your-guide-employment-standards-act-0/public-holidays
//          https://uwo.ca/philosophy/undergraduate/important%20dates.html
export const HOLIDAYS: readonly string[] = [
  '2026-09-07', // Labour Day
  '2026-09-30', // National Day for Truth and Reconciliation (non-instructional at Western)
  '2026-10-12', // Thanksgiving
  '2026-12-25', // Christmas Day
  '2026-12-26', // Boxing Day
  '2027-01-01', // New Year's Day
  '2027-02-15', // Family Day
  '2027-03-26', // Good Friday
  '2027-05-24', // Victoria Day
  '2027-07-01', // Canada Day
  '2027-08-02', // Civic Holiday
];
