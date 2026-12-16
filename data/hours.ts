import type { StaticSchedule } from '@/lib/hours';

// Hand-written schedules for non-library buildings (library hours come from LibCal).

const weekdays = (from: string, to: string) => [{ from, to }];

export const STATIC_SCHEDULES: Record<string, StaticSchedule> = {
  // University Community Centre.
  // Source: Western USC contact page, https://westernusc.ca/contact-us
  //   "Monday - Friday 6:00 am - 8:00 pm; Saturday-Sunday 8:00 am - 5:00 pm; Stat holidays building will be closed".
  // Another (older-looking) USC page lists 8:30-4:30 weekdays; we use the newer one. Verify at (519) 661-3574.
  // Statutory-holiday closures below are approximate: add dates as the term calendar firms up.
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
    overrides: {
      '2026-12-25': null, // Christmas Day
      '2026-12-26': null, // Boxing Day
      '2027-01-01': null, // New Year's Day
    },
  },

  // Generic academic building (classroom/lounge areas). approximate: no published source.
  'default-academic': {
    id: 'default-academic',
    weekly: {
      0: null,
      1: weekdays('07:30', '22:00'),
      2: weekdays('07:30', '22:00'),
      3: weekdays('07:30', '22:00'),
      4: weekdays('07:30', '22:00'),
      5: weekdays('07:30', '18:00'),
      6: weekdays('09:00', '17:00'),
    },
    overrides: {
      '2026-12-25': null,
      '2026-12-26': null,
      '2027-01-01': null,
    },
  },

  // King's University College, Cardinal Carter Library.
  // Source: Western Thrive blog 'Hidden Campus Gems', https://uwo.ca/se/thrive/blog/2025/hidden-campus-gems.html
  //   "8:00 a.m. to 10:00 p.m. on weekdays; 8:00 a.m. to 8:00 p.m. on weekends" (exam period). approximate outside exams.
  'kings-library': {
    id: 'kings-library',
    weekly: {
      0: weekdays('08:00', '20:00'),
      1: weekdays('08:00', '22:00'),
      2: weekdays('08:00', '22:00'),
      3: weekdays('08:00', '22:00'),
      4: weekdays('08:00', '22:00'),
      5: weekdays('08:00', '22:00'),
      6: weekdays('08:00', '20:00'),
    },
    overrides: {
      '2026-12-25': null,
      '2026-12-26': null,
      '2027-01-01': null,
    },
  },
};
