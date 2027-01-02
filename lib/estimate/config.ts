// How full places usually are, by the hour: the numbers. lib/estimate/estimate.ts puts them together.
//
// "Full" goes by places, not seats: to somebody who comes alone, a table for four with two people at it is taken. lib/floors/crowd.ts
// has how many places a seat of each kind is worth. So 60% of the seats at shared tables is about all of the places there.
//
// Nobody publishes how full Western's buildings are, so the curves are from where people were counted, set to what is known here:
//  [Seatfinder] head counts and sensors, years of them, at KIT Karlsruhe, Darmstadt, Tübingen and Kassel
//               https://seatfinder.bibliothek.kit.edu/karlsruhe/
//  [Mannheim]   four libraries, 2024 to 2025, with terms much like ours  https://github.com/robert-kratz/uni-mannheim-bib-scraper
//  [StonyBrook] https://library.stonybrook.edu/how-busy-are-the-libraries/
//  [Florida]    https://github.com/alanna-robbert/scrape-UF-libraries
//  [Queens]     Stauffer Library in Kingston, the library most like Weldon: 69% of its seats at the busiest time of an ordinary November
//               day  https://campusbusy.co.uk/
//  [Occuspace]  140 places at 38 universities in the US and Canada, 2023
//               https://www.burohappold.com/articles/seven-surprising-space-usage-trends-for-colleges-and-universities/
//  [UBC]        students' reports of 2017: how full 16 places to eat and sit were at noon, and the lounges of the student centre on five visits
//               https://sustain.ubc.ca/sites/default/files/seedslibrary/LunchHubs_Reportv5%20SEEDS_0.pdf
//               https://sustain.ubc.ca/sites/default/files/seedslibrary/Group%204%20-%20Final%20Report_0.pdf
//  [Wisconsin]  everyone through the doors of a student centre, by the hour, 2021
//               https://union.wisc.edu/sites/default/files/document/2025-06/UC-Materials-11.16.21.pdf
//  [Berkeley]   62,184 head counts in a campus gym, 2015 to 2017  https://github.com/SanazSyavashi/Crowdedness-at-the-Campus-Gym-LG
//  [25Live]     when each room at Western is booked, and for how many  https://25live.collegenet.com/pro/uwo
//  [Plan17]     Western Libraries' space plan: Weldon "frequently at capacity", with 2,400 seats (it has some 1,700 now)
//               https://www.lib.uwo.ca/files/spacemasterplan/spacemasterplan.pdf
//  [Weldon22]   Western Libraries' own count of Weldon: as full from 11 to 1 as from 2 to 4, a third as full before 10
//               https://www.lib.uwo.ca/files/research/Weldon%20Renovated%20Space%20Assessment%20Report.pdf
import type { DayType, Phase, ProfileId } from '@/lib/types';

/** [hour 0-24, share taken 0-1] anchors; must include hour 0 and 24. */
type Anchors = readonly (readonly [number, number])[];

/** 48 half-hour values (index 0 = 00:00) by linear interpolation between anchors. */
function curve(anchors: Anchors): number[] {
  return Array.from({ length: 48 }, (_, i) => {
    const h = i / 2;
    for (let k = 1; k < anchors.length; k++) {
      const [h1, v1] = anchors[k]!;
      const [h0, v0] = anchors[k - 1]!;
      if (h <= h1) return Math.round((v0 + ((v1 - v0) * (h - h0)) / (h1 - h0)) * 1000) / 1000;
    }
    return anchors[anchors.length - 1]![1];
  });
}

/** The share of the places that is taken in an ordinary week in the middle of term, one value per half hour (Toronto). */
export const PROFILES: Record<ProfileId, Record<DayType, number[]>> = {
  // Weldon and Taylor. They fill from ten, are at their fullest from two to half past four, and stay busy all evening. At three that is
  // about 70% of the seats: what Queen's counts in Stauffer, and bags. Until the end of February Weldon is the only large library
  // open at weekends, so those are fuller than elsewhere.
  'big-library': {
    weekday: curve([
      [0, 0.22], [1, 0.13], [2, 0.08], [5, 0.04], [7, 0.04], [8, 0.1], [9, 0.28], [10, 0.5], [11, 0.7], [12, 0.81], [13, 0.88],
      [14, 0.925], [15, 0.935], [16, 0.925], [17, 0.87], [18, 0.79], [19, 0.76], [20, 0.75], [21, 0.7], [22, 0.58], [23, 0.42], [24, 0.22],
    ]),
    friday: curve([
      [0, 0.2], [2, 0.07], [5, 0.04], [7, 0.04], [8, 0.08], [9, 0.24], [10, 0.42], [11, 0.59], [12, 0.7], [13, 0.76],
      [14, 0.79], [15, 0.78], [16, 0.72], [17, 0.6], [18, 0.45], [19, 0.35], [21, 0.25], [23, 0.12], [24, 0.08],
    ]),
    saturday: curve([
      [0, 0.08], [2, 0.04], [8, 0.03], [9, 0.07], [10, 0.2], [11, 0.32], [12, 0.43], [13, 0.52], [14, 0.57], [15, 0.59], [16, 0.59],
      [17, 0.56], [18, 0.49], [19, 0.44], [21, 0.37], [23, 0.18], [24, 0.1],
    ]),
    sunday: curve([
      [0, 0.07], [2, 0.04], [8, 0.03], [9, 0.07], [10, 0.2], [11, 0.34], [12, 0.49], [13, 0.61], [14, 0.68], [15, 0.72], [16, 0.73],
      [17, 0.7], [18, 0.65], [20, 0.64], [21, 0.61], [22, 0.51], [23, 0.37], [24, 0.2],
    ]),
  },
  // The libraries of one faculty: a little over half as full as the central one, and early to empty.
  'small-library': {
    weekday: curve([
      [0, 0.04], [7, 0.03], [8, 0.08], [9, 0.22], [10, 0.37], [11, 0.48], [12, 0.54], [13, 0.59], [14, 0.63], [15, 0.64], [16, 0.59],
      [17, 0.48], [18, 0.37], [19, 0.31], [21, 0.23], [23, 0.1], [24, 0.05],
    ]),
    friday: curve([
      [0, 0.04], [8, 0.06], [9, 0.16], [10, 0.27], [11, 0.36], [13, 0.43], [14, 0.45], [15, 0.43], [16, 0.37], [17, 0.28], [18, 0.18], [21, 0.08], [24, 0.03],
    ]),
    saturday: curve([[0, 0.03], [9, 0.04], [11, 0.12], [13, 0.19], [15, 0.23], [17, 0.2], [20, 0.1], [24, 0.03]]),
    sunday: curve([[0, 0.03], [9, 0.04], [11, 0.14], [13, 0.25], [15, 0.32], [17, 0.31], [20, 0.22], [24, 0.05]]),
  },
  // Places with food: packed from half past eleven to half past one, then a long slope.
  'student-centre': {
    weekday: curve([
      [0, 0.05], [6, 0.03], [7, 0.05], [8, 0.15], [9, 0.35], [10, 0.58], [11, 0.82], [11.5, 0.92], [12, 0.96], [13, 0.965], [14, 0.91],
      [15, 0.87], [16, 0.83], [17, 0.74], [18, 0.65], [19, 0.52], [20, 0.38], [21, 0.28], [22, 0.2], [24, 0.05],
    ]),
    friday: curve([
      [0, 0.05], [7, 0.05], [8, 0.12], [9, 0.3], [10, 0.5], [11, 0.72], [12, 0.88], [13, 0.89], [14, 0.78], [15, 0.72], [16, 0.62],
      [17, 0.5], [18, 0.38], [19, 0.28], [20, 0.2], [24, 0.04],
    ]),
    saturday: curve([[0, 0.04], [8, 0.03], [10, 0.1], [12, 0.25], [14, 0.3], [16, 0.28], [18, 0.2], [24, 0.04]]),
    sunday: curve([[0, 0.04], [8, 0.03], [10, 0.08], [12, 0.24], [15, 0.32], [17, 0.3], [20, 0.16], [24, 0.04]]),
  },
  // Atriums, lounges and commons of a faculty. They go by the class timetable, and lunch.
  'faculty-lounge': {
    weekday: curve([
      [0, 0.03], [7, 0.03], [8, 0.12], [9, 0.32], [10, 0.52], [11, 0.68], [12, 0.83], [13, 0.84], [14, 0.79], [15, 0.72], [16, 0.62],
      [17, 0.53], [18, 0.39], [19, 0.3], [20, 0.25], [21, 0.17], [22, 0.1], [24, 0.03],
    ]),
    friday: curve([
      [0, 0.03], [7, 0.03], [8, 0.1], [9, 0.27], [10, 0.43], [11, 0.58], [12, 0.74], [13, 0.74], [14, 0.62], [15, 0.5], [16, 0.37],
      [17, 0.25], [18, 0.15], [20, 0.08], [24, 0.03],
    ]),
    saturday: curve([[0, 0.03], [9, 0.03], [12, 0.12], [15, 0.15], [18, 0.08], [24, 0.03]]),
    sunday: curve([[0, 0.03], [10, 0.03], [13, 0.14], [16, 0.19], [20, 0.14], [24, 0.03]]),
  },
  // The lounge of the Rec Centre goes by the gym's day [Berkeley]: busiest from five to eight. How full it gets is our guess.
  'sports-centre': {
    weekday: curve([
      [0, 0.03], [6, 0.05], [7, 0.2], [8, 0.3], [9, 0.36], [10, 0.4], [12, 0.45], [14, 0.42], [15, 0.48], [16, 0.62], [17, 0.74],
      [18, 0.74], [19, 0.68], [20, 0.64], [21, 0.64], [22, 0.55], [23, 0.35], [24, 0.1],
    ]),
    friday: curve([[0, 0.03], [6, 0.05], [7, 0.2], [9, 0.36], [12, 0.45], [15, 0.5], [17, 0.58], [18, 0.48], [20, 0.3], [24, 0.03]]),
    saturday: curve([[0, 0.03], [8, 0.03], [9, 0.12], [12, 0.34], [17, 0.4], [20, 0.25], [24, 0.03]]),
    sunday: curve([[0, 0.03], [8, 0.03], [9, 0.1], [12, 0.3], [17, 0.38], [20, 0.35], [23, 0.2], [24, 0.05]]),
  },
  // The share of Western's rooms with 200 seats and more that had a class in them, in two weeks of [25Live]. Only for when it isn't
  // known what the hall itself is booked for (data/bookings.ts).
  'lecture-hall': {
    weekday: curve([
      [0, 0.02], [8, 0.02], [8.5, 0.75], [9.5, 0.92], [11.5, 0.95], [12.5, 0.9], [13.5, 0.94], [14.5, 0.91], [15.5, 0.85], [16.5, 0.7],
      [17.5, 0.59], [18.5, 0.35], [19, 0.56], [20, 0.46], [21, 0.21], [22, 0.02], [24, 0.02],
    ]),
    friday: curve([
      [0, 0.02], [8, 0.02], [8.5, 0.57], [9.5, 0.7], [10.5, 0.7], [11.5, 0.88], [12.5, 0.84], [13.5, 0.77], [14.5, 0.65], [15.5, 0.42],
      [16.5, 0.38], [17.5, 0.23], [19, 0.19], [20, 0.08], [21, 0.02], [24, 0.02],
    ]),
    saturday: curve([[0, 0.02], [8.5, 0.05], [10, 0.1], [16, 0.1], [18, 0.02], [24, 0.02]]),
    sunday: curve([[0, 0.02], [10, 0.05], [16, 0.05], [18, 0.02], [24, 0.02]]),
  },
};

/** Log-odds to add in the morning (until 11), in the afternoon (at 3) and in the evening (from 8), and in a straight line in between. */
export type Shift = readonly [morning: number, afternoon: number, evening: number];
export const SHIFT_HOURS: Shift = [11, 15, 20];

/** What a time of term does to those curves. Added in log-odds, so that a place that is nearly full gets fuller but never past full. */
interface Season {
  /** Only this share of the usual crowd is there. */
  share?: number;
  /** The same for the use of lecture halls, by classes or exams. */
  halls?: number;
  library?: Shift;
  elsewhere?: number;
  /** No classes, and everyone studies, so that a library's weekends are nearly like its other days (EXAM_DAYS). */
  exams?: true;
}

/**
 * From counts in twelve terms at Stony Brook, Virginia and Florida, and at Queen's: libraries have their busiest days and evenings in the
 * last week of classes, stay nearly as full through exams, and are half empty for the last few days of them. Lounges and food courts
 * live off classes, so exams do nothing for them, and the Rec Centre's lounge takes no notice of any of it.
 */
export const SEASONS: Record<Phase, Season> = {
  'term-start': {},
  regular: {},
  midterms: { library: [0.2, 0.2, 0.2], elsewhere: 0.2 },
  'reading-week': { share: 0.4, halls: 0.05 },
  'exam-eve': { library: [0.6, 1.2, 1.8], elsewhere: 0.7, exams: true },
  'final-exams': { library: [0.6, 1, 1], halls: 0.4, exams: true },
  'exams-end': { library: [-1.5, -1.5, -1.5], elsewhere: -1, halls: 0.4, exams: true },
  'holiday-closure': { share: 0.1, halls: 0.02 },
  summer: { share: 0.25, halls: 0.3 },
};
/** What a library's day at the end of the week lacks on its others then, in log-odds. */
export const EXAM_DAYS: Record<DayType, number> = { weekday: 0, friday: -0.5, saturday: -0.7, sunday: 0 };

/**
 * The first weeks of a term. Libraries start it nearly as full as ever in the morning and much emptier in the evening: from the same
 * counts. Elsewhere people sit between classes, and campus is as busy from the first day (Waterloo, 2020): the little that is left
 * is our guess.
 */
export const FIRST_WEEKS: readonly { library: Shift; elsewhere: number }[] = [
  { library: [-0.3, -1.1, -1.8], elsewhere: -0.4 },
  { library: [-0.15, -0.5, -1.2], elsewhere: -0.2 },
  { library: [-0.1, -0.35, -0.8], elsewhere: -0.1 },
  { library: [0, 0, -0.3], elsewhere: 0 },
];

/** What study room bookings say about the seats around them, in log-odds per unit of the share booked, and at most. */
export const LIVE_GAIN = 1.2;
export const LIVE_MAX = 0.4;
/** It fades to nothing over this many hours ahead. */
export const LIVE_FADE_HOURS = 4;
/** Rooms booked at a usual hour, for each share of the library's places taken then. Our guess, until enough has been collected to know. */
export const ROOMS_BOOKED = 0.85;
/** Smallest adjustment that is given as a reason. */
export const LIVE_REASON_MIN = 0.15;

/** The chance that a lecture hall with nothing booked in it isn't locked, and isn't taken all the same. Our guess: nobody says. */
export const FREE_HALL = 0.6;

/** Points that shared tables have to take off a chance to be given as a reason. */
export const TABLES_REASON_MIN = 15;

/**
 * The words for a chance, from this percentage up. Most libraries that publish how full they are end their first level, of lots of
 * space, where half of the seats are taken or sooner, and Edinburgh at 70%. Here it ends at about 65% of the places at single desks,
 * and 40% at shared tables, which is a quarter of the seats.
 */
export const LABEL_THRESHOLDS = { lots: 85, some: 50, tight: 15 } as const;

export const FORECAST_STEP_MS = 30 * 60_000;
export const FORECAST_MAX_POINTS = 48;
