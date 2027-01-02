import { describe, expect, test } from 'vitest';
import { chanceAt, logistic, logit, shownChance } from '@/lib/estimate/chance';
import { EXAM_DAYS, FIRST_WEEKS, LABEL_THRESHOLDS, LIVE_MAX, PROFILES, SEASONS } from '@/lib/estimate/config';
import {
  estimateBookable,
  estimateSpot,
  forecast,
  liveNudge,
  type EstimateContext,
} from '@/lib/estimate/estimate';
import type { OpenState } from '@/lib/hours';
import { fromTorontoLocal, torontoParts } from '@/lib/time';
import type { DayType, Phase, ProfileId, Spot } from '@/lib/types';

function spotWith(over: Partial<Spot> = {}): Spot {
  return {
    id: 't',
    name: 'Test spot',
    buildingId: 'b',
    floor: '1',
    kind: 'library-floor',
    seats: 100,
    seatsSource: 'official',
    noise: 'quiet',
    amenities: [],
    profile: 'big-library',
    confidence: 'high',
    ...over,
  };
}

const OPEN: OpenState = { known: true, open: true, closesAt: fromTorontoLocal('2026-10-14 23:00') };

function ctx(over: Partial<EstimateContext> = {}): EstimateContext {
  return {
    at: fromTorontoLocal('2026-10-14 14:00'),
    phase: 'regular',
    dayType: 'weekday',
    halfHour: 28,
    open: OPEN,
    ...over,
  };
}

describe('liveNudge', () => {
  const booked = (bookedRatio: number, hoursAhead = 0) => ({ bookedRatio, hoursAhead });

  test('0 with no signal', () => expect(liveNudge(undefined, 0.5)).toBe(0));

  test('goes by what is usual for the hour: full rooms say a lot on a quiet morning and little on a busy afternoon', () => {
    expect(liveNudge(booked(0.9), 0.3)).toBeCloseTo(LIVE_MAX);
    expect(liveNudge(booked(0.9), 0.95)).toBeLessThan(0.15);
    expect(liveNudge(booked(0.9), 0.95)).toBeGreaterThan(0);
    expect(liveNudge(booked(0.3), 0.95)).toBeCloseTo(-LIVE_MAX);
  });

  test('is capped either way, also for times gone by', () => {
    for (const hours of [0, -2]) {
      expect(liveNudge(booked(1, hours), 0)).toBeCloseTo(LIVE_MAX);
      expect(liveNudge(booked(0, hours), 1)).toBeCloseTo(-LIVE_MAX);
    }
  });

  test('fades to nothing four hours ahead', () => {
    expect(liveNudge(booked(1, 2), 0)).toBeCloseTo(LIVE_MAX / 2);
    expect(liveNudge(booked(1, 4), 0)).toBe(0);
    expect(liveNudge(booked(1, 9), 0)).toBe(0);
  });
});

describe('estimateSpot', () => {
  test('closed spot overrides everything', () => {
    const e = estimateSpot(spotWith({ closed: { reason: 'Renovation' } }), ctx());
    expect(e.label).toBe('Closed');
    expect(e.status).toBe('closed');
    expect(e.percent).toBeNull();
    expect(e.why).toEqual(['Renovation']);
  });

  test('indefinite spot closure never reports a guessed opensAt', () => {
    const opensAt = fromTorontoLocal('2026-10-15 08:00');
    const e = estimateSpot(spotWith({ closed: { reason: 'Renovation' } }), ctx({ open: { known: true, open: false, opensAt } }));
    expect(e.status).toBe('closed');
    expect(e).not.toHaveProperty('opensAt');
  });

  test('a lecture hall goes by what it is booked for, whatever its size', () => {
    const hall = (room: EstimateContext['room'], seats = 690) => estimateSpot(spotWith({ profile: 'lecture-hall', seats }), ctx({ room }));
    const until = fromTorontoLocal('2026-10-14 16:30');
    expect(hall({ booked: true, until })).toMatchObject({ status: 'open', percent: 5, label: 'Very unlikely', why: ["The lecture hall is booked until 4:30 PM, by Western's room calendar"] });
    expect(hall({ booked: false, until })).toMatchObject({ percent: 60, label: 'Some space', why: ["The lecture hall is free until 4:30 PM, by Western's room calendar"] });
    expect(hall({ booked: false, until: null }).why).toEqual(["The lecture hall is free for the rest of the day, by Western's room calendar"]);
    expect(hall({ booked: true, until }, 20).percent).toBe(5);
  });

  test('a lecture hall is not worth going to with less than an hour before the next class', () => {
    const free = (until: string) => estimateSpot(spotWith({ profile: 'lecture-hall' }), ctx({ room: { booked: false, until: fromTorontoLocal(`2026-10-14 ${until}`) } }));
    expect(free('15:00').label).toBe('Some space');
    expect(free('14:30')).toMatchObject({ percent: 30, label: 'Tight' });
  });

  test('one whose bookings are not known goes by how often big halls are in use', () => {
    const hall = (over: Partial<EstimateContext>) => estimateSpot(spotWith({ profile: 'lecture-hall' }), ctx(over));
    expect(PROFILES['lecture-hall'].weekday[23]).toBe(0.95);
    expect(hall({ halfHour: 23 })).toMatchObject({ percent: 5, why: ['Big halls at Western are in use about 95% of the time at this hour'] });
    expect(hall({ halfHour: 23, phase: 'reading-week' }).percent).toBe(95);
    expect(hall({ halfHour: 23, phase: 'final-exams' }).percent).toBe(60);
    // The first weeks have as many classes as any other.
    expect(hall({ halfHour: 36, week: 1 }).percent).toBe(hall({ halfHour: 36 }).percent);
  });

  test('a place that an event has is closed for that reason, and for certain, though its hours are approximate', () => {
    const opensAt = fromTorontoLocal('2026-10-14 17:30');
    const closed: OpenState = { known: true, open: false, opensAt };
    const e = estimateSpot(spotWith({ profile: 'faculty-lounge' }), ctx({ open: closed, event: true, hoursApproximate: true }));
    expect(e).toEqual({ status: 'closed', percent: null, label: 'Closed', confidence: 'high', why: ['Booked for an event'], opensAt: opensAt.toISOString() });
    expect(estimateSpot(spotWith(), ctx({ open: closed })).why).toEqual([]);
  });

  test('rooms that have to be booked have no chance: whether one is free is not a guess to make', () => {
    const booked = spotWith({ bookAt: 'https://x.test/' });
    const e = estimateSpot(booked, ctx());
    expect(e).toMatchObject({ status: 'open', percent: null, label: 'Unknown', why: ['Has to be booked'], closesAt: OPEN.closesAt!.toISOString() });
    expect(e).not.toHaveProperty('taken');
    expect(estimateSpot(booked, ctx({ open: { known: true, open: false } })).label).toBe('Closed');
    expect(estimateSpot(booked, ctx({ open: { known: false, open: false } })).status).toBe('unknown-hours');
  });

  test('says how much of the place is taken, unless it is closed', () => {
    expect(estimateSpot(spotWith(), ctx()).taken).toBe(PROFILES['big-library'].weekday[28]);
    expect(estimateSpot(spotWith({ pull: 1 }), ctx({ halfHour: 20 })).taken).toBeCloseTo(logistic(logit(PROFILES['big-library'].weekday[20]) + 1), 3);
    expect(estimateSpot(spotWith({ closed: { reason: 'Renovation' } }), ctx())).not.toHaveProperty('taken');
  });

  test('the chance goes by how full it is and how many of its seats are at tables, not by how many seats there are', () => {
    const taken = PROFILES['big-library'].weekday[24];
    for (const seats of [15, 100, 540]) {
      expect(estimateSpot(spotWith({ seats }), ctx({ halfHour: 24 })).percent).toBe(shownChance(chanceAt(taken)));
      expect(estimateSpot(spotWith({ seats, atTables: 0.8 }), ctx({ halfHour: 24 })).percent).toBe(shownChance(chanceAt(taken, 0.8)));
    }
  });

  test('live signal moves percent: busy signal < none < quiet signal', () => {
    const at = (bookedRatio?: number) =>
      estimateSpot(spotWith(), ctx({ halfHour: 26, ...(bookedRatio === undefined ? {} : { signal: { bookedRatio, hoursAhead: 0 } }) })).percent!;
    expect(at(1)).toBeLessThan(at()!);
    expect(at(0.3)).toBeGreaterThan(at()!);
  });

  test('closed.until is inclusive through that Toronto date, then lifts', () => {
    const s = spotWith({ closed: { until: '2026-10-14', reason: 'Flood' } });
    expect(estimateSpot(s, ctx()).label).toBe('Closed');
    const next = ctx({ at: fromTorontoLocal('2026-10-15 10:00') });
    expect(estimateSpot(s, next).status).toBe('open');
  });

  test('outside hours gives Closed with opensAt', () => {
    const opensAt = fromTorontoLocal('2026-10-15 08:00');
    const e = estimateSpot(spotWith(), ctx({ open: { known: true, open: false, opensAt } }));
    expect(e).toMatchObject({ status: 'closed', percent: null, label: 'Closed', opensAt: opensAt.toISOString() });
  });

  test('open estimate carries closesAt and the spot confidence', () => {
    const e = estimateSpot(spotWith({ confidence: 'medium' }), ctx());
    expect(e.status).toBe('open');
    expect(e.closesAt).toBe(OPEN.closesAt!.toISOString());
    expect(e.confidence).toBe('medium');
  });

  const percentIn = (phase: Phase, over: Partial<EstimateContext> = {}, profile: ProfileId = 'big-library') => estimateSpot(spotWith({ profile }), ctx({ halfHour: 24, phase, ...over })).percent!;

  test('a library gets fuller towards exams, and empties in reading week and after them', () => {
    expect(percentIn('midterms')).toBeLessThan(percentIn('regular'));
    expect(percentIn('final-exams')).toBeLessThan(percentIn('midterms'));
    expect(percentIn('exam-eve', { halfHour: 40 })).toBeLessThan(percentIn('final-exams', { halfHour: 40 }));
    for (const quiet of ['exams-end', 'reading-week', 'summer', 'holiday-closure'] as const) expect(percentIn(quiet), quiet).toBeGreaterThan(percentIn('regular'));
  });

  test('exams keep a library busy late into the night', () => {
    const taken = (phase: Phase, halfHour: number) => estimateSpot(spotWith(), ctx({ phase, halfHour })).taken!;
    for (const halfHour of [42, 46, 2]) expect(taken('exam-eve', halfHour), String(halfHour)).toBeGreaterThan(taken('regular', halfHour) + 0.1);
  });

  test('exams fill libraries on any day of the week, and lounges no more than classes do', () => {
    expect(EXAM_DAYS.sunday).toBe(0);
    expect(percentIn('final-exams', { dayType: 'sunday' })).toBe(percentIn('final-exams'));
    for (const dayType of ['friday', 'saturday'] as const) {
      expect(percentIn('final-exams', { dayType }), dayType).toBeGreaterThan(percentIn('final-exams'));
      expect(percentIn('final-exams', { dayType }), dayType).toBeLessThan(percentIn('regular', { dayType }));
    }
    expect(percentIn('final-exams', {}, 'faculty-lounge')).toBe(percentIn('regular', {}, 'faculty-lounge'));
  });

  test('a term begins quieter, less so each week: libraries most of all in the evening, lounges hardly', () => {
    const weeks = (halfHour: number, profile?: ProfileId) => [1, 2, 3, 4, 5].map(week => percentIn('regular', { week, halfHour }, profile));
    for (const halfHour of [22, 30, 40]) {
      expect(weeks(halfHour), String(halfHour)).toEqual([...weeks(halfHour)].sort((a, b) => b - a));
      expect(weeks(halfHour)[4]).toBe(percentIn('regular', { halfHour }));
    }
    expect(weeks(30)[0]).toBeGreaterThan(weeks(30)[4] + 20);
    expect(weeks(20)[0] - weeks(20)[4]).toBeLessThanOrEqual(5);
    expect(weeks(25, 'student-centre')[0] - weeks(25, 'student-centre')[4]).toBeLessThanOrEqual(10);
  });

  test('the shift of a season runs in a straight line from eleven to three to eight, and the small hours go with the evening', () => {
    const [morning, afternoon, evening] = FIRST_WEEKS[0].library;
    const shift = (halfHour: number) => logit(estimateSpot(spotWith(), ctx({ halfHour, week: 1 })).taken!) - logit(PROFILES['big-library'].weekday[halfHour]);
    expect(shift(18)).toBeCloseTo(morning, 1);
    expect(shift(22)).toBeCloseTo(morning, 1);
    expect(shift(26)).toBeCloseTo((morning + afternoon) / 2, 1);
    expect(shift(30)).toBeCloseTo(afternoon, 1);
    expect(shift(35)).toBeCloseTo((afternoon + evening) / 2, 1);
    expect(shift(40)).toBeCloseTo(evening, 1);
    expect(shift(1)).toBeCloseTo(evening, 1);
  });

  test('elsewhere the first weeks are only a little quieter, the same at any hour', () => {
    const shift = (halfHour: number, week: number) => logit(estimateSpot(spotWith({ profile: 'faculty-lounge' }), ctx({ halfHour, week })).taken!) - logit(PROFILES['faculty-lounge'].weekday[halfHour]);
    for (const halfHour of [20, 26, 36]) expect(shift(halfHour, 1)).toBeCloseTo(FIRST_WEEKS[0].elsewhere, 1);
    expect(shift(26, 4)).toBeCloseTo(0, 2);
  });

  test("the Rec Centre's lounge takes no notice of classes or exams", () => {
    const taken = (over: Partial<EstimateContext>) => estimateSpot(spotWith({ profile: 'sports-centre' }), ctx({ halfHour: 36, ...over })).taken;
    for (const over of [{ week: 1 }, { phase: 'final-exams' }, { phase: 'midterms' }] as const) expect(taken(over)).toBe(taken({}));
  });

  test('says so when shared tables are what makes it hard', () => {
    const why = (atTables?: number, halfHour = 26) => estimateSpot(spotWith({ atTables }), ctx({ halfHour })).why;
    expect(why(1)).toContain("Mostly shared tables, and half of people won't join a stranger");
    expect(why(0.3)).toHaveLength(1);
    expect(why()).toHaveLength(1);
    expect(why(1, 14)).toHaveLength(1); // nobody there yet
  });

  test('why includes Exam season and a strong-signal booked message', () => {
    const e = estimateSpot(spotWith(), ctx({ halfHour: 18, phase: 'final-exams', signal: { bookedRatio: 0.9, hoursAhead: 0 } }));
    expect(e.why).toContain('Exam season');
    expect(e.why).toContain('90% of the study rooms are booked, more than usual');
  });

  test('weak signal adds no booked message; regular adds no phase message', () => {
    const e = estimateSpot(spotWith(), ctx({ signal: { bookedRatio: 0.8, hoursAhead: 0 } }));
    expect(e.why.some(w => w.includes('study rooms'))).toBe(false);
    expect(e.why).not.toContain('Exam season');
  });

  test('says how full it usually is, to the nearest 5%', () => {
    const why = (taken: number) => estimateSpot(spotWith({ pull: logit(taken) - logit(0.925) }), ctx()).why;
    expect(PROFILES['big-library'].weekday[28]).toBe(0.925);
    expect(why(0.72)).toEqual(['Usually about 70% full at this hour']);
    expect(why(0.98)).toEqual(['Usually full at this hour']);
    expect(why(0.04)).toEqual(['Usually nearly empty at this hour']);
  });

  test('a guess is never certain, and no finer than 5%', () => {
    for (const pull of [-20, -2, -1, 0, 0.3, 1, 2, 20]) {
      const { percent } = estimateSpot(spotWith({ pull }), ctx());
      expect(percent! % 5, `pull ${pull}`).toBe(0);
      expect(percent).toBeGreaterThanOrEqual(5);
      expect(percent).toBeLessThanOrEqual(95);
    }
    expect(estimateSpot(spotWith({ pull: 20 }), ctx()).percent).toBe(5);
    expect(estimateSpot(spotWith({ pull: -20 }), ctx()).percent).toBe(95);
  });

  test('pull makes a place fill sooner or later than others of its kind', () => {
    const at = (pull?: number) => estimateSpot(spotWith({ pull }), ctx({ halfHour: 26 })).percent!;
    expect(at(0.5)).toBeLessThan(at());
    expect(at(-0.5)).toBeGreaterThan(at());
  });

  test('labels follow thresholds, which follow what libraries call each level', () => {
    const label = (taken: number) => estimateSpot(spotWith({ pull: logit(taken) - logit(0.925) }), ctx()).label;
    expect(label(0.6)).toBe('Lots of space');
    expect(label(0.78)).toBe('Some space');
    expect(label(0.9)).toBe('Tight');
    expect(label(0.97)).toBe('Very unlikely');
    expect(LABEL_THRESHOLDS).toEqual({ lots: 85, some: 50, tight: 15 });
  });

  test('unknown hours gives unknown-hours status and confidence lowered one step', () => {
    const unknown: OpenState = { known: false, open: false };
    const e = estimateSpot(spotWith({ confidence: 'high' }), ctx({ open: unknown }));
    expect(e.status).toBe('unknown-hours');
    expect(e.confidence).toBe('medium');
    expect(e.percent).not.toBeNull();
    expect(e.why).toContain('Hours unknown');
    expect(estimateSpot(spotWith({ confidence: 'medium' }), ctx({ open: unknown })).confidence).toBe('low');
    expect(estimateSpot(spotWith({ confidence: 'low' }), ctx({ open: unknown })).confidence).toBe('low');
  });
});

describe('PROFILES', () => {
  const days: DayType[] = ['weekday', 'friday', 'saturday', 'sunday'];
  test('every curve has 48 values in [0,1]', () => {
    for (const id of Object.keys(PROFILES) as ProfileId[]) {
      for (const d of days) {
        const c = PROFILES[id][d];
        expect(c).toHaveLength(48);
        for (const v of c) {
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  test('are at their fullest when places like them are: libraries in the afternoon, food at noon', () => {
    const peak = (id: ProfileId) => PROFILES[id].weekday.indexOf(Math.max(...PROFILES[id].weekday)) / 2;
    expect(peak('big-library')).toBe(15);
    expect(peak('small-library')).toBe(15);
    expect(peak('student-centre')).toBe(13);
    expect(peak('faculty-lounge')).toBe(13);
    expect(peak('sports-centre')).toBe(17);
  });

  test('libraries are quiet before nine, and busier on a Sunday afternoon than on a Saturday', () => {
    expect(PROFILES['big-library'].weekday[17]).toBeLessThan(0.25);
    expect(PROFILES['big-library'].sunday[30]).toBeGreaterThan(PROFILES['big-library'].saturday[30]);
    expect(PROFILES['big-library'].sunday[30]).toBeLessThan(PROFILES['big-library'].friday[30]);
  });

  test('every time of term has a season, and a term begins quieter', () => {
    expect(Object.keys(SEASONS)).toHaveLength(9);
    for (const i of [0, 1, 2]) {
      const shifts = FIRST_WEEKS.map(w => w.library[i]);
      expect(shifts).toEqual([...shifts].sort((a, b) => a - b));
      expect(Math.max(...shifts)).toBeLessThanOrEqual(0);
    }
  });
});

describe('forecast', () => {
  const ctxAt = (d: Date): EstimateContext => {
    const p = torontoParts(d);
    return ctx({ at: d, halfHour: p.halfHour, open: { known: true, open: true, closesAt: OPEN.closesAt } });
  };

  test('stops at closesAt with 30-minute steps', () => {
    const from = fromTorontoLocal('2026-10-14 21:00');
    const pts = forecast(spotWith(), from, ctxAt);
    expect(pts.map(p => p.at)).toEqual([
      from.toISOString(),
      fromTorontoLocal('2026-10-14 21:30').toISOString(),
      fromTorontoLocal('2026-10-14 22:00').toISOString(),
      fromTorontoLocal('2026-10-14 22:30').toISOString(),
    ]);
    expect(pts[0]).toHaveProperty('percent');
    expect(pts[0]).toHaveProperty('label');
  });

  test('is capped at 48 points', () => {
    const far: OpenState = { known: true, open: true, closesAt: fromTorontoLocal('2026-10-16 23:00') };
    const pts = forecast(spotWith(), fromTorontoLocal('2026-10-14 00:00'), d => ({ ...ctxAt(d), open: far }));
    expect(pts).toHaveLength(48);
  });

  test('a place that never closes gets the whole day ahead, also from late in the evening', () => {
    const pts = forecast(spotWith(), fromTorontoLocal('2026-10-14 23:30'), d => ({ ...ctxAt(d), open: { known: true, open: true } }));
    expect(pts).toHaveLength(48);
    expect(pts.every(p => p.percent !== null)).toBe(true);
  });

  test('before opening, runs to the next Toronto midnight', () => {
    const closed = (d: Date): EstimateContext => ({
      ...ctxAt(d),
      open: { known: true, open: false, opensAt: fromTorontoLocal('2026-10-14 08:00') },
    });
    const from = fromTorontoLocal('2026-10-14 06:00');
    const pts = forecast(spotWith(), from, closed);
    expect(pts).toHaveLength(36);
    expect(pts[0]!.label).toBe('Closed');
    expect(pts.at(-1)!.at).toBe(fromTorontoLocal('2026-10-14 23:30').toISOString());
  });
});

describe('estimateBookable', () => {
  test('true gives 100 / Lots of space / high', () => {
    expect(estimateBookable(true, OPEN)).toMatchObject({ status: 'open', percent: 100, label: 'Lots of space', confidence: 'high' });
  });
  test('false gives 0 / Very unlikely', () => {
    expect(estimateBookable(false, OPEN)).toMatchObject({ percent: 0, label: 'Very unlikely', confidence: 'high' });
  });
  test('null gives Unknown, percent null, low, unavailable reason', () => {
    expect(estimateBookable(null, OPEN)).toMatchObject({
      status: 'open',
      percent: null,
      label: 'Unknown',
      confidence: 'low',
      why: ["Live bookings aren't available"],
    });
  });
  test('closed hours give the Closed estimate', () => {
    const opensAt = fromTorontoLocal('2026-10-15 08:00');
    const e = estimateBookable(true, { known: true, open: false, opensAt });
    expect(e).toMatchObject({ status: 'closed', percent: null, label: 'Closed', opensAt: opensAt.toISOString() });
  });
  test('unknown hours keep the answer with status unknown-hours', () => {
    expect(estimateBookable(true, { known: false, open: false }).status).toBe('unknown-hours');
  });
});

describe('approximate hours', () => {
  test('lowers confidence one step and says so', () => {
    const e = estimateSpot(spotWith({ confidence: 'high' }), ctx({ hoursApproximate: true }));
    expect(e.status).toBe('open');
    expect(e.confidence).toBe('medium');
    expect(e.why).toContain('Hours are approximate');
    expect(estimateSpot(spotWith({ confidence: 'medium' }), ctx({ hoursApproximate: true })).confidence).toBe('low');
    expect(estimateSpot(spotWith({ confidence: 'low' }), ctx({ hoursApproximate: true })).confidence).toBe('low');
    expect(estimateSpot(spotWith({ confidence: 'high' }), ctx()).why).not.toContain('Hours are approximate');
  });

  test('closed because the approximate hours say so: low confidence', () => {
    const opensAt = fromTorontoLocal('2026-10-15 07:30');
    const e = estimateSpot(spotWith(), ctx({ hoursApproximate: true, open: { known: true, open: false, opensAt } }));
    expect(e).toMatchObject({ status: 'closed', confidence: 'low', opensAt: opensAt.toISOString() });
    expect(e.why).toContain('Hours are approximate');
  });

  test('a spot closure is unaffected by approximate hours', () => {
    const e = estimateSpot(spotWith({ closed: { reason: 'Renovation' } }), ctx({ hoursApproximate: true }));
    expect(e).toMatchObject({ status: 'closed', confidence: 'high', why: ['Renovation'] });
  });

  test('unknown hours and approximate lower confidence only once', () => {
    const e = estimateSpot(spotWith({ confidence: 'high' }), ctx({ hoursApproximate: true, open: { known: false, open: false } }));
    expect(e.status).toBe('unknown-hours');
    expect(e.confidence).toBe('medium');
    expect(e.why).toContain('Hours unknown');
  });
});

describe('live booking reason', () => {
  const why = (bookedRatio: number) => estimateSpot(spotWith(), ctx({ halfHour: 20, signal: { bookedRatio, hoursAhead: 0 } })).why;

  test('is given when it makes a difference, in either direction', () => {
    expect(why(0.8)).toContain('80% of the study rooms are booked, more than usual');
    expect(why(0.1)).toContain('Only 10% of the study rooms are booked, fewer than usual');
  });

  test('leaves alone what is said of how full it usually is', () => {
    expect(why(1)[0]).toBe(why(0)[0]);
  });

  test('is not when it is about what it always is at that hour', () => {
    expect(why(0.45).join()).not.toContain('study rooms');
  });
});

test('a closure with a first day begins with that Toronto day', () => {
  const spot = spotWith({ closed: { reason: 'Demolition', from: '2026-10-14' } });
  expect(estimateSpot(spot, ctx({ at: new Date('2026-10-14T03:59:00Z') })).label).not.toBe('Closed'); // 23:59 on the 13th
  expect(estimateSpot(spot, ctx({ at: new Date('2026-10-14T04:00:00Z') }))).toMatchObject({ label: 'Closed', why: ['Demolition'] });
  expect(estimateSpot(spot, ctx({ at: fromTorontoLocal('2027-06-01 12:00') })).label).toBe('Closed');
});

describe('a closure with an end date', () => {
  const spot = spotWith({ closed: { reason: 'Renovation', until: '2026-10-14' } });

  test('holds until the last minute of that Toronto day, and lifts at midnight', () => {
    // 2026-10-15T03:59Z is 23:59 on the 14th in Toronto, already the 15th in UTC.
    expect(estimateSpot(spot, ctx({ at: new Date('2026-10-15T03:59:00Z') })).label).toBe('Closed');
    expect(estimateSpot(spot, ctx({ at: new Date('2026-10-15T04:00:00Z') })).label).not.toBe('Closed');
  });
});

describe('forecast across a clock change', () => {
  const run = (from: string, closes: string) => {
    const open: OpenState = { known: true, open: true, closesAt: fromTorontoLocal(closes) };
    return forecast(spotWith(), fromTorontoLocal(from), d => ctx({ at: d, halfHour: torontoParts(d).halfHour, open }));
  };
  const wall = (points: { at: string }[]) => points.map(p => torontoParts(new Date(p.at)).minutes);

  test('fall back: the repeated hour appears twice, in real half hours', () => {
    const points = run('2026-10-31 23:00', '2026-11-01 03:00');
    expect(points).toHaveLength(10);
    expect(wall(points)).toEqual([1380, 1410, 0, 30, 60, 90, 60, 90, 120, 150]);
  });

  test('spring forward: the skipped hour does not appear', () => {
    const points = run('2027-03-13 23:00', '2027-03-14 03:00');
    expect(wall(points)).toEqual([1380, 1410, 0, 30, 60, 90]);
  });
});
