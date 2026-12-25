import type { DayType, Phase, ProfileId } from '@/lib/types';

/** How much a phase scales a profile's base occupancy. */
export const PHASE_MULTIPLIER: Record<Phase, number> = {
  'term-start': 0.85,
  regular: 1.0,
  midterms: 1.25,
  'reading-week': 0.5,
  'exam-eve': 1.35,
  'final-exams': 1.5,
  'holiday-closure': 0.2,
  summer: 0.35,
};

/** Occupancy points per unit of (bookedRatio - normalRatio). */
export const LIVE_GAIN = 0.5;
/** Largest live adjustment to occupancy (0.20 = 20 points). */
export const LIVE_MAX_NUDGE = 0.2;
/** The live nudge fades linearly to zero over this many hours ahead. */
export const LIVE_FADE_HOURS = 4;
/** Fraction of rooms booked at a typical hour. */
export const NORMAL_BOOKED_RATIO = 0.5;
/** Seats of free space at which finding one is ~63% likely. */
export const FIND_SCALE = 8;
/** Occupancy ceiling, so a spot with seats is never exactly 0%. */
export const MAX_OCCUPANCY = 0.98;
export const LABEL_THRESHOLDS = { lots: 70, filling: 40, tight: 15 } as const;
/** Smallest live adjustment to occupancy that is given as a reason. */
export const LIVE_REASON_MIN_NUDGE = 0.05;
/** Profile occupancy at or above / at or below which the hour itself is given as a reason. */
export const BUSY_OCCUPANCY = 0.7;
export const QUIET_OCCUPANCY = 0.25;
export const FORECAST_STEP_MS = 30 * 60_000;
export const FORECAST_MAX_POINTS = 48;

/** [hour 0-24, occupancy 0-1] anchors; must include hour 0 and 24. */
type Anchors = readonly (readonly [number, number])[];

/** 48 half-hour values (index 0 = 00:00) by linear interpolation between anchors. */
function curve(anchors: Anchors): number[] {
  return Array.from({ length: 48 }, (_, i) => {
    const h = i / 2;
    for (let k = 1; k < anchors.length; k++) {
      const [h1, v1] = anchors[k]!;
      const [h0, v0] = anchors[k - 1]!;
      if (h <= h1) return Math.round((v0 + ((v1 - v0) * (h - h0)) / (h1 - h0)) * 100) / 100;
    }
    return anchors[anchors.length - 1]![1];
  });
}

const BIG_WEEKDAY: Anchors = [
  [0, 0.2], [2, 0.08], [7, 0.06], [8, 0.2], [9, 0.45], [11, 0.78],
  [13, 0.88], [15.5, 0.85], [17.5, 0.65], [19, 0.6], [21.5, 0.55], [23, 0.4], [24, 0.25],
];

/**
 * Occupancy fraction by profile and day type, one value per half hour (Toronto).
 * Reasoning: libraries are empty before 9am and fill through midday; Friday and
 * Saturday are lighter, especially in the evening; Sunday afternoon and evening
 * is the weekend catch-up peak for big libraries. Quiet libraries run slightly
 * lower but later into the evening. Student centres follow meals and the day;
 * faculty lounges are mostly weekday-daytime; lecture halls are full of
 * classes through the weekday daytime and free up in the evening and weekend.
 */
export const PROFILES: Record<ProfileId, Record<DayType, number[]>> = {
  'big-library': {
    weekday: curve(BIG_WEEKDAY),
    friday: curve([
      [0, 0.15], [2, 0.06], [7, 0.05], [8, 0.15], [9, 0.35], [11, 0.65],
      [13, 0.75], [15, 0.7], [17, 0.45], [19, 0.3], [22, 0.2], [24, 0.12],
    ]),
    saturday: curve([
      [0, 0.1], [2, 0.05], [9, 0.05], [10, 0.2], [12, 0.45], [14, 0.55],
      [16, 0.5], [19, 0.35], [22, 0.25], [24, 0.15],
    ]),
    sunday: curve([
      [0, 0.1], [2, 0.05], [10, 0.05], [11, 0.2], [13, 0.5], [15, 0.72],
      [18, 0.8], [21, 0.7], [23, 0.45], [24, 0.3],
    ]),
  },
  'quiet-library': {
    weekday: curve([
      [0, 0.15], [2, 0.05], [8, 0.05], [9, 0.3], [11, 0.65], [13, 0.78],
      [16, 0.75], [18, 0.6], [21, 0.5], [23, 0.3], [24, 0.2],
    ]),
    friday: curve([
      [0, 0.1], [2, 0.04], [8, 0.04], [9, 0.25], [11, 0.55], [14, 0.65],
      [17, 0.4], [20, 0.2], [24, 0.1],
    ]),
    saturday: curve([
      [0, 0.08], [9, 0.04], [11, 0.2], [14, 0.4], [17, 0.35], [21, 0.2], [24, 0.1],
    ]),
    sunday: curve([
      [0, 0.08], [10, 0.04], [12, 0.25], [15, 0.6], [19, 0.7], [22, 0.5], [24, 0.25],
    ]),
  },
  'small-library': {
    weekday: curve([
      [0, 0.05], [8, 0.05], [9, 0.25], [11, 0.55], [14, 0.65], [16, 0.6],
      [18, 0.4], [21, 0.3], [24, 0.1],
    ]),
    friday: curve([
      [0, 0.05], [8, 0.05], [10, 0.3], [13, 0.5], [15, 0.45], [18, 0.2], [24, 0.05],
    ]),
    saturday: curve([[0, 0.05], [10, 0.05], [13, 0.25], [16, 0.25], [20, 0.1], [24, 0.05]]),
    sunday: curve([[0, 0.05], [11, 0.05], [14, 0.3], [18, 0.45], [21, 0.35], [24, 0.1]]),
  },
  'student-centre': {
    weekday: curve([
      [0, 0.05], [7, 0.05], [9, 0.3], [11, 0.65], [12.5, 0.9], [14, 0.75],
      [16, 0.6], [18, 0.55], [20, 0.35], [22, 0.15], [24, 0.05],
    ]),
    friday: curve([
      [0, 0.05], [8, 0.05], [10, 0.3], [12.5, 0.8], [15, 0.55], [18, 0.3], [24, 0.05],
    ]),
    saturday: curve([[0, 0.05], [10, 0.05], [12, 0.3], [14, 0.35], [18, 0.2], [24, 0.05]]),
    sunday: curve([[0, 0.05], [11, 0.05], [13, 0.3], [16, 0.4], [20, 0.3], [24, 0.05]]),
  },
  'faculty-lounge': {
    weekday: curve([
      [0, 0.05], [8, 0.05], [9, 0.3], [11, 0.6], [13, 0.7], [16, 0.55], [18, 0.3], [20, 0.15], [24, 0.05],
    ]),
    friday: curve([[0, 0.05], [8, 0.05], [10, 0.35], [13, 0.5], [16, 0.3], [18, 0.1], [24, 0.05]]),
    saturday: curve([[0, 0.05], [12, 0.05], [14, 0.15], [24, 0.05]]),
    sunday: curve([[0, 0.05], [12, 0.05], [15, 0.2], [19, 0.2], [24, 0.05]]),
  },
  // Lecture halls: occupied by classes (high on weekday daytime, with the
  // 10-minute change gaps ignored), mostly free evenings and weekends.
  'lecture-hall': {
    weekday: curve([
      [0, 0.02], [8, 0.05], [9, 0.8], [12, 0.9], [16, 0.85], [17.5, 0.5], [19, 0.25], [21, 0.15], [24, 0.02],
    ]),
    friday: curve([
      [0, 0.02], [8, 0.05], [9, 0.75], [12, 0.8], [15, 0.6], [17, 0.3], [19, 0.1], [24, 0.02],
    ]),
    saturday: curve([[0, 0.02], [9, 0.05], [12, 0.25], [16, 0.2], [24, 0.02]]),
    sunday: curve([[0, 0.02], [10, 0.05], [14, 0.2], [19, 0.3], [24, 0.02]]),
  },
};
