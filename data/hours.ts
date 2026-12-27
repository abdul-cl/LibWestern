import type { StaticSchedule } from '@/lib/hours';
import { addDaysISO } from '@/lib/time';

// Hand-written schedules for non-library buildings (library hours come from LibCal).

const span = (from: string, to: string) => [{ from, to }];
const ALL_DAY = span('00:00', '24:00');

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
      0: span('08:00', '17:00'),
      1: span('06:00', '20:00'),
      2: span('06:00', '20:00'),
      3: span('06:00', '20:00'),
      4: span('06:00', '20:00'),
      5: span('06:00', '20:00'),
      6: span('08:00', '17:00'),
    },
    overrides: WINTER_BREAK,
  },

  // Generic academic building (classroom/lounge areas). approximate: no published source.
  'default-academic': {
    id: 'default-academic',
    approximate: true,
    weekly: {
      0: null,
      1: span('07:30', '22:00'),
      2: span('07:30', '22:00'),
      3: span('07:30', '22:00'),
      4: span('07:30', '22:00'),
      5: span('07:30', '18:00'),
      6: span('09:00', '17:00'),
    },
    overrides: WINTER_BREAK,
  },

  // The Richard Ivey Building.
  // Source: https://www.ivey.uwo.ca/iveybrand/event-planning/facilities/: Monday to Thursday 7 a.m. to 7 p.m., Friday to 5 p.m.,
  //   weekends 11 a.m. to 5 p.m., closed on statutory holidays. It says they can change after December exams and in summer.
  ivey: {
    id: 'ivey',
    weekly: {
      0: span('11:00', '17:00'),
      1: span('07:00', '19:00'),
      2: span('07:00', '19:00'),
      3: span('07:00', '19:00'),
      4: span('07:00', '19:00'),
      5: span('07:00', '17:00'),
      6: span('11:00', '17:00'),
    },
    overrides: WINTER_BREAK,
  },

  // The Social Science Centre.
  // Source: https://ssts.uwo.ca/access/ssc-card-access.html: doors open Monday to Friday 6:00 to 22:30, weekends 7:00 to 22:30.
  ssc: {
    id: 'ssc',
    weekly: {
      0: span('07:00', '22:30'),
      1: span('06:00', '22:30'),
      2: span('06:00', '22:30'),
      3: span('06:00', '22:30'),
      4: span('06:00', '22:30'),
      5: span('06:00', '22:30'),
      6: span('07:00', '22:30'),
    },
    overrides: WINTER_BREAK,
  },

  // The Schmeichel Building (SEI).
  // Source: https://entrepreneurship.uwo.ca, the building's space use policy of September 2025: open daily 7:00 to 21:00.
  sei: {
    id: 'sei',
    weekly: {
      0: span('07:00', '21:00'),
      1: span('07:00', '21:00'),
      2: span('07:00', '21:00'),
      3: span('07:00', '21:00'),
      4: span('07:00', '21:00'),
      5: span('07:00', '21:00'),
      6: span('07:00', '21:00'),
    },
    overrides: WINTER_BREAK,
  },

  // Rooms whose students can get in at any hour with their card.
  // Sources: the Ivey page above ("24/7" for Ivey students) and https://ssc.uwo.ca/graduate/study_rooms.html (rooms 4095 to 4097).
  'any-hour': {
    id: 'any-hour',
    weekly: { 0: ALL_DAY, 1: ALL_DAY, 2: ALL_DAY, 3: ALL_DAY, 4: ALL_DAY, 5: ALL_DAY, 6: ALL_DAY },
    overrides: WINTER_BREAK,
  },

  // The Social Science undergraduates' Reading Room, SSC 1051.
  // Source: https://ssc.uwo.ca/undergraduate/Reading_Room.html: Monday to Friday, 7 a.m. to 7 p.m., closed on weekends.
  'ssc-reading-room': {
    id: 'ssc-reading-room',
    weekly: {
      0: null,
      1: span('07:00', '19:00'),
      2: span('07:00', '19:00'),
      3: span('07:00', '19:00'),
      4: span('07:00', '19:00'),
      5: span('07:00', '19:00'),
      6: null,
    },
    overrides: WINTER_BREAK,
  },

  // The FIMS Graduate Library, FNB 3020.
  // Source: https://lib.fims.uwo.ca: Monday to Thursday 10 a.m. to 7 p.m., Friday to 4 p.m., Saturday 1 p.m. to 4 p.m.
  'fims-grad-library': {
    id: 'fims-grad-library',
    weekly: {
      0: null,
      1: span('10:00', '19:00'),
      2: span('10:00', '19:00'),
      3: span('10:00', '19:00'),
      4: span('10:00', '19:00'),
      5: span('10:00', '16:00'),
      6: span('13:00', '16:00'),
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
      0: span('08:00', '20:00'),
      1: span('08:00', '22:00'),
      2: span('08:00', '22:00'),
      3: span('08:00', '22:00'),
      4: span('08:00', '22:00'),
      5: span('08:00', '22:00'),
      6: span('08:00', '20:00'),
    },
    overrides: WINTER_BREAK,
  },
};
