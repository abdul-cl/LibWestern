import { HOLIDAYS } from '@/data/calendar';
import type { StaticSchedule } from '@/lib/hours';
import { addDaysISO } from '@/lib/time';
import type { Interval } from '@/lib/types';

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
/** Every date of a range with the hours of its day of the week. */
function onDays(from: string, to: string, hours: (dow: number) => Interval[] | null): Record<string, Interval[] | null> {
  const out: Record<string, Interval[] | null> = {};
  for (let d = from; d <= to; d = addDaysISO(d, 1)) out[d] = hours(new Date(`${d}T00:00:00Z`).getUTCDay());
  return out;
}
const WINTER_BREAK = closedRange('2026-12-23', '2027-01-03');
/** Western closes on statutory holidays. September 30 isn't one in Ontario: there are no classes, but the buildings are open. */
const CLOSED_DAYS: Record<string, null> = {
  ...WINTER_BREAK,
  ...Object.fromEntries(HOLIDAYS.filter(d => !d.endsWith('-09-30')).map(d => [d, null])),
};

export const STATIC_SCHEDULES: Record<string, StaticSchedule> = {
  // University Community Centre. approximate: the students' council gives two answers.
  // Sources: its vice-president said in November 2024 that the building is open 24 hours
  //   (https://www.lib.uwo.ca/files/aboutwl/sac/2024-11-26.pdf), as does the Ivey HBA blog of March 2026. Western has classes there until
  //   21:30 this winter (https://25live.collegenet.com/pro/uwo).
  //   The council's contact page (https://westernusc.ca/contact-us) still says Monday to Friday 6:00 to 20:00, weekends 8:00 to 17:00,
  //   closed on statutory holidays.
  ucc: {
    id: 'ucc',
    approximate: true,
    weekly: { 0: ALL_DAY, 1: ALL_DAY, 2: ALL_DAY, 3: ALL_DAY, 4: ALL_DAY, 5: ALL_DAY, 6: ALL_DAY },
    overrides: CLOSED_DAYS,
  },

  // The Spoke. Source: https://www.the-spoke.ca: open every day from 8:00 to 23:00.
  'ucc-spoke': {
    id: 'ucc-spoke',
    weekly: {
      0: span('08:00', '23:00'),
      1: span('08:00', '23:00'),
      2: span('08:00', '23:00'),
      3: span('08:00', '23:00'),
      4: span('08:00', '23:00'),
      5: span('08:00', '23:00'),
      6: span('08:00', '23:00'),
    },
    overrides: CLOSED_DAYS,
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
    overrides: CLOSED_DAYS,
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
    overrides: CLOSED_DAYS,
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
    overrides: CLOSED_DAYS,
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
    overrides: CLOSED_DAYS,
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
    overrides: CLOSED_DAYS,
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
    overrides: CLOSED_DAYS,
  },

  // King's University College, Cardinal Carter Library, January 4 to April 30, 2027.
  // Source: https://www.kings.uwo.ca/community/library/about-us/
  'kings-library': {
    id: 'kings-library',
    weekly: {
      0: span('10:00', '18:00'),
      1: span('08:00', '21:00'),
      2: span('08:00', '21:00'),
      3: span('08:00', '21:00'),
      4: span('08:00', '21:00'),
      5: span('08:00', '18:00'),
      6: span('10:00', '18:00'),
    },
    overrides: {
      ...CLOSED_DAYS,
      '2027-03-28': null, // Easter Sunday
      ...onDays('2027-02-13', '2027-02-21', dow => (dow === 0 || dow === 6 ? null : span('09:00', '17:00'))), // reading week
      '2027-02-15': null,
      ...onDays('2027-04-10', '2027-04-30', dow => (dow === 0 || dow === 6 ? span('08:00', '20:00') : span('08:00', '22:00'))), // exams
      '2027-04-30': span('08:00', '19:00'),
    },
  },

  // Huron's library. Source: https://huronu.ca/library/. It stays open later in exams.
  'huron-library': {
    id: 'huron-library',
    weekly: {
      0: span('10:00', '20:00'),
      1: span('08:00', '21:00'),
      2: span('08:00', '21:00'),
      3: span('08:00', '21:00'),
      4: span('08:00', '21:00'),
      5: span('08:00', '21:00'),
      6: span('10:00', '20:00'),
    },
    overrides: CLOSED_DAYS,
  },

  // The Western Student Recreation Centre.
  // Source: https://www.uwo.ca/campusrec/schedules/index.html, read on 2027-01-02. It has the same hours in April's exams as in December's.
  'rec-centre': {
    id: 'rec-centre',
    weekly: {
      0: span('09:00', '23:30'),
      1: span('06:30', '23:30'),
      2: span('06:30', '23:30'),
      3: span('06:30', '23:30'),
      4: span('06:30', '23:30'),
      5: span('06:30', '20:00'),
      6: span('09:00', '20:00'),
    },
    overrides: {
      ...onDays('2027-04-10', '2027-04-30', dow => (dow === 0 || dow === 6 ? span('09:00', '20:00') : span('06:30', dow === 5 ? '20:00' : '22:00'))), // exams
      ...onDays('2027-05-01', '2027-08-31', dow => (dow === 0 || dow === 6 ? span('09:00', '17:00') : span('06:30', '20:00'))), // summer
      ...CLOSED_DAYS,
      '2027-01-03': span('09:00', '23:30'),
      '2027-02-13': span('09:00', '17:00'), // reading week
      '2027-02-14': span('09:00', '17:00'),
      '2027-02-16': span('06:30', '22:00'),
      '2027-02-17': span('06:30', '22:00'),
      '2027-02-18': span('06:30', '22:00'),
    },
  },
};
