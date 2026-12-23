import type { StaticSchedule } from '@/lib/hours';
import { addDaysISO } from '@/lib/time';

// Hand-written schedules for non-library buildings (library hours come from LibCal).

const weekdays = (from: string, to: string) => [{ from, to }];

// Winter-break closure: every date from Dec 23, 2026 through Jan 3, 2027 inclusive (covers Dec 25, Dec 26 and Jan 1).
// Source: Western Academic Calendar Sessional Dates 2026/27: 'Winter Break - All Years' Dec 23, 2026 - Jan 3, 2027
// (westerncalendar.uwo.ca); Western's 2025-26 holiday closure ran Dec 23, 2025 - Jan 5, 2026.
// Approximate: building-specific closure dates for 2026-27 not yet published.
function closedRange(from: string, to: string): Record<string, null> {
  const out: Record<string, null> = {};
  for (let d = from; d <= to; d = addDaysISO(d, 1)) out[d] = null;
  return out;
}
const WINTER_BREAK = closedRange('2026-12-23', '2027-01-03');

export const STATIC_SCHEDULES: Record<string, StaticSchedule> = {
  // University Community Centre.
  // Source: Western USC contact page, https://westernusc.ca/contact-us
  //   "Monday - Friday 6:00 am - 8:00 pm; Saturday-Sunday 8:00 am - 5:00 pm; Stat holidays building will be closed".
  // Another (older-looking) USC page lists 8:30-4:30 weekdays; we use the newer one. Verify at (519) 661-3574.
  // Statutory-holiday closures are approximate: only the winter break is listed; add dates as the term calendar firms up.
  ucc: {
    id: 'ucc',
    weekly: {
      0: weekdays('08:00', '17:00'),
      1: weekdays('06:00', '20:00'),
      2: weekdays('06:00', '20:00'),
      3: weekdays('06:00', '20:00'),
      4: weekdays('06:00', '20:00'),
      5: weekdays('06:00', '20:00'),
      6: weekdays('08:00', '17:00'),
    },
    overrides: WINTER_BREAK,
  },

  // Generic academic building (classroom/lounge areas). approximate: no published source.
  'default-academic': {
    id: 'default-academic',
    approximate: true,
    weekly: {
      0: null,
      1: weekdays('07:30', '22:00'),
      2: weekdays('07:30', '22:00'),
      3: weekdays('07:30', '22:00'),
      4: weekdays('07:30', '22:00'),
      5: weekdays('07:30', '18:00'),
      6: weekdays('09:00', '17:00'),
    },
    overrides: WINTER_BREAK,
  },

  // Common spaces in the former Beryl Ivey Library, now Western International College. The library closed on
  // 2024-05-01 (lib.uwo.ca/news/2024/brescia_library_integration_faq.html).
  // Source: Western Gazette, "WesternIC takes over former Brescia library space": Monday to Friday, 8 a.m. to 6 p.m.
  //   approximate: no weekend hours are given, so weekends are treated as closed.
  'brescia-commons': {
    id: 'brescia-commons',
    approximate: true,
    weekly: {
      0: null,
      1: weekdays('08:00', '18:00'),
      2: weekdays('08:00', '18:00'),
      3: weekdays('08:00', '18:00'),
      4: weekdays('08:00', '18:00'),
      5: weekdays('08:00', '18:00'),
      6: null,
    },
    overrides: WINTER_BREAK,
  },

  // King's University College, Cardinal Carter Library.
  // Source: Western Thrive blog 'Hidden Campus Gems', https://uwo.ca/se/thrive/blog/2025/hidden-campus-gems.html
  //   "8:00 a.m. to 10:00 p.m. on weekdays; 8:00 a.m. to 8:00 p.m. on weekends" (exam period). approximate outside exams.
  'kings-library': {
    id: 'kings-library',
    approximate: true,
    weekly: {
      0: weekdays('08:00', '20:00'),
      1: weekdays('08:00', '22:00'),
      2: weekdays('08:00', '22:00'),
      3: weekdays('08:00', '22:00'),
      4: weekdays('08:00', '22:00'),
      5: weekdays('08:00', '22:00'),
      6: weekdays('08:00', '20:00'),
    },
    overrides: WINTER_BREAK,
  },
};
