import { describe, expect, test } from 'vitest';
import { LABEL_THRESHOLDS, PHASE_MULTIPLIER, PROFILES } from '@/lib/estimate/config';
import {
  estimateBookable,
  estimateSpot,
  forecast,
  liveNudge,
  seatChance,
  type EstimateContext,
} from '@/lib/estimate/estimate';
import type { OpenState } from '@/lib/hours';
import { fromTorontoLocal, torontoParts } from '@/lib/time';
import type { DayType, ProfileId, Spot } from '@/lib/types';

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

describe('seatChance', () => {
  test('is the chance that not every place you look at is taken, with the square root of the seats as places to look at', () => {
    expect(seatChance(4, 0.5)).toBe(75);
    expect(seatChance(100, 0.9)).toBe(65);
  });

  test('a big floor at 85% occupancy has space; a small lounge about an even chance', () => {
    expect(seatChance(400, 0.85)).toBe(96);
    expect(seatChance(20, 0.85)).toBe(52);
  });

  test('a floor can be too full for its size to help', () => {
    expect(seatChance(540, 0.98)).toBe(37);
    expect(seatChance(80, 0.98)).toBe(17);
  });

  test('from nobody there to every seat taken', () => {
    expect(seatChance(50, 0)).toBe(100);
    expect(seatChance(50, 1)).toBe(0);
  });
});

describe('liveNudge', () => {
  test('0 with no signal', () => expect(liveNudge()).toBe(0));

  test('capped at +/-0.20', () => {
    expect(liveNudge({ bookedRatio: 1, normalRatio: 0, hoursAhead: 0 })).toBeCloseTo(0.2);
    expect(liveNudge({ bookedRatio: 0, normalRatio: 1, hoursAhead: 0 })).toBeCloseTo(-0.2);
  });

  test('gain applies below the cap and fades linearly', () => {
    expect(liveNudge({ bookedRatio: 0.7, normalRatio: 0.5, hoursAhead: 0 })).toBeCloseTo(0.1);
    expect(liveNudge({ bookedRatio: 0.7, normalRatio: 0.5, hoursAhead: 2 })).toBeCloseTo(0.05);
  });

  test('past times (negative hoursAhead) do not exceed the cap', () => {
    expect(liveNudge({ bookedRatio: 1, normalRatio: 0, hoursAhead: -2 })).toBeCloseTo(0.2);
    expect(liveNudge({ bookedRatio: 0, normalRatio: 1, hoursAhead: -2 })).toBeCloseTo(-0.2);
  });

  test('zero at hoursAhead >= 4', () => {
    expect(liveNudge({ bookedRatio: 1, normalRatio: 0, hoursAhead: 4 })).toBe(0);
    expect(liveNudge({ bookedRatio: 1, normalRatio: 0, hoursAhead: 9 })).toBe(0);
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

  test('a lecture hall is free or it has a class: its chance is the share of time it has none, whatever its size', () => {
    const hall = (seats: number) => estimateSpot(spotWith({ profile: 'lecture-hall', seats }), ctx({ halfHour: 24 }));
    expect(PROFILES['lecture-hall'].weekday[24]).toBe(0.9);
    expect(hall(690)).toMatchObject({ percent: 10, label: 'Very unlikely' });
    expect(hall(96).percent).toBe(10);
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
    expect(estimateSpot(spotWith({ floorWeight: 1.013 }), ctx()).taken).toBe(0.881); // 0.87 * 1.013, to three places
    expect(estimateSpot(spotWith({ closed: { reason: 'Renovation' } }), ctx())).not.toHaveProperty('taken');
  });

  test('live signal moves percent: busy signal < none < quiet signal', () => {
    const s = spotWith({ seats: 12 });
    const at = (bookedRatio: number) =>
      estimateSpot(s, ctx({ halfHour: 20, signal: { bookedRatio, normalRatio: 0.5, hoursAhead: 0 } })).percent!;
    const none = estimateSpot(s, ctx({ halfHour: 20 })).percent!;
    expect(none).toBeGreaterThan(20);
    expect(none).toBeLessThan(90);
    expect(at(1)).toBeLessThan(none);
    expect(at(0)).toBeGreaterThan(none);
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

  test('final-exams raises occupancy vs regular', () => {
    const s = spotWith({ seats: 60 });
    const reg = estimateSpot(s, ctx()).percent!;
    const fin = estimateSpot(s, ctx({ phase: 'final-exams' })).percent!;
    expect(fin).toBeLessThan(reg);
  });

  test('why includes Exam season and a strong-signal booked message', () => {
    const e = estimateSpot(
      spotWith(),
      ctx({ phase: 'final-exams', signal: { bookedRatio: 0.9, normalRatio: 0.5, hoursAhead: 0 } }),
    );
    expect(e.why).toContain('Exam season');
    expect(e.why).toContain('90% of rooms here are booked');
  });

  test('weak signal adds no booked message; regular adds no phase message', () => {
    const e = estimateSpot(spotWith(), ctx({ signal: { bookedRatio: 0.55, normalRatio: 0.5, hoursAhead: 0 } }));
    expect(e.why.some(w => w.includes('rooms here'))).toBe(false);
    expect(e.why).not.toContain('Exam season');
  });

  test('busy and quiet hours are explained', () => {
    const busy = estimateSpot(spotWith(), ctx({ halfHour: 28 }));
    expect(PROFILES['big-library'].weekday[28]).toBeGreaterThanOrEqual(0.7);
    expect(busy.why).toContain('Usually busy at this hour');
    const quiet = estimateSpot(spotWith(), ctx({ halfHour: 12 }));
    expect(PROFILES['big-library'].weekday[12]).toBeLessThanOrEqual(0.25);
    expect(quiet.why).toContain('Usually quiet at this hour');
  });

  test('occupancy never exceeds 0.98 even with everything pushing it up', () => {
    const e = estimateSpot(
      spotWith({ seats: 100, floorWeight: 10 }),
      ctx({ phase: 'final-exams', signal: { bookedRatio: 1, normalRatio: 0, hoursAhead: 0 } }),
    );
    expect(e.percent).toBeGreaterThan(0);
    expect(e.percent).toBe(seatChance(100, 0.98));
  });

  test('floorWeight scales occupancy', () => {
    const base = estimateSpot(spotWith({ seats: 60 }), ctx()).percent!;
    const heavy = estimateSpot(spotWith({ seats: 60, floorWeight: 1.2 }), ctx()).percent!;
    expect(heavy).toBeLessThan(base);
  });

  test('labels follow thresholds', () => {
    expect(estimateSpot(spotWith({ seats: 1000 }), ctx()).label).toBe('Lots of space');
    expect(estimateSpot(spotWith({ seats: 9 }), ctx()).label).toBe('Tight');
    expect(estimateSpot(spotWith({ seats: 1 }), ctx()).label).toBe('Very unlikely');
    expect(LABEL_THRESHOLDS).toEqual({ lots: 70, filling: 40, tight: 15 });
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

  test('big-library weekday peak between halfHour 22 and 32 is >= 0.7', () => {
    expect(Math.max(...PROFILES['big-library'].weekday.slice(22, 33))).toBeGreaterThanOrEqual(0.7);
  });

  test('libraries are quiet before 9am; Sunday afternoon is busy for big libraries', () => {
    expect(PROFILES['big-library'].weekday[12]).toBeLessThan(0.25);
    expect(PROFILES['big-library'].sunday[30]).toBeGreaterThanOrEqual(0.6);
  });

  test('phase multipliers are pinned', () => {
    expect(PHASE_MULTIPLIER['final-exams']).toBe(1.5);
    expect(PHASE_MULTIPLIER.regular).toBe(1);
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
  const why = (bookedRatio: number) =>
    estimateSpot(spotWith(), ctx({ halfHour: 20, signal: { bookedRatio, normalRatio: 0.5, hoursAhead: 0 } })).why;

  test('a 10 point gap from normal is worth mentioning in either direction', () => {
    expect(why(0.6)).toContain('60% of rooms here are booked');
    expect(why(0.4)).toContain('40% of rooms here are booked');
  });

  test('a smaller gap is not', () => {
    expect(why(0.59).join()).not.toContain('rooms here');
  });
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
