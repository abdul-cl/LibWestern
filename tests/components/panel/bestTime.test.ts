import { describe, expect, test } from 'vitest';
import { bestTime, bestTimeTitle, clockRange, hourTicks, spokenStrip } from '@/components/panel/bestTime';
import type { ForecastPoint } from '@/lib/map/validate';

const HALF_HOUR = 30 * 60_000;
const label = (p: number | null) => (p === null ? 'Closed' : p >= 70 ? 'Lots of space' : p >= 40 ? 'Some space' : p >= 15 ? 'Tight' : 'Very unlikely');

/** A forecast as the API sends it: half-hourly from an instant that need not be on the half hour. */
const forecast = (from: string, percents: (number | null)[]): ForecastPoint[] =>
  percents.map((percent, i) => ({ at: new Date(Date.parse(from) + i * HALF_HOUR).toISOString(), percent, label: label(percent) }));

// Wed Dec 16, 2026 in Toronto (UTC-5).
const AT_1037 = '2026-12-16T15:37:00Z';
const AT_1900 = '2026-12-17T00:00:00Z';

/** Looked at live, as the forecast arrives. */
const live = (from: string, percents: (number | null)[]) => bestTime(forecast(from, percents), new Date(from));
const summary = (from: string, percents: (number | null)[]) => live(from, percents).summary;
const marked = (from: string, percents: (number | null)[]) => {
  const { slots, best } = live(from, percents);
  return best && clockRange(slots[best.from].start, slots[best.to - 1].start + HALF_HOUR);
};

describe('clockRange', () => {
  const at = (iso: string) => Date.parse(iso);
  test.each([
    ['7 to 9 PM', '2026-12-17T00:00:00Z', '2026-12-17T02:00:00Z'],
    ['10:30 AM to 1 PM', '2026-12-16T15:30:00Z', '2026-12-16T18:00:00Z'],
    ['10 AM to noon', '2026-12-16T15:00:00Z', '2026-12-16T17:00:00Z'],
    ['noon to 2:30 PM', '2026-12-16T17:00:00Z', '2026-12-16T19:30:00Z'],
    ['10 PM to midnight', '2026-12-17T03:00:00Z', '2026-12-17T05:00:00Z'],
    ['11 PM to 1 AM', '2026-12-17T04:00:00Z', '2026-12-17T06:00:00Z'],
    ['7 to 9 PM', '2026-07-01T23:00:00Z', '2026-07-02T01:00:00Z'],
  ])('%s', (text, from, to) => expect(clockRange(at(from), at(to))).toBe(text));
});

describe('bestTime slots', () => {
  test('each point stands for the clock half hour it falls in', () => {
    const { slots } = live(AT_1037, [90, 80]);
    expect(slots.map(s => new Date(s.start).toISOString())).toEqual(['2026-12-16T15:30:00.000Z', '2026-12-16T16:00:00.000Z']);
  });

  test('closed time is left off the ends and kept as a gap in between', () => {
    const { slots } = live(AT_1037, [null, null, 90, null, 40, null, null]);
    expect(slots.map(s => s.percent)).toEqual([90, null, 40]);
  });

  test('a place open round the clock stops at 6 AM: the morning after is another day', () => {
    const { slots } = live(AT_1037, Array<number>(48).fill(50));
    expect(clockRange(slots[0].start, slots[slots.length - 1].start + HALF_HOUR)).toBe('10:30 AM to 6 AM');
    expect(slots).toHaveLength(39);
  });
});

describe('bestTime as time goes by', () => {
  const points = forecast(AT_1037, [100, 100, 99, 60, 55, 60, 100, 100]);
  const at = (clock: string) => bestTime(points, new Date(`2026-12-16T${clock}:00Z`));

  test('a half hour goes when it is over, not when the next answer comes', () => {
    expect(at('15:59').slots).toHaveLength(8);
    expect(at('16:00').slots).toHaveLength(7);
    expect(at('16:29').summary).toBe('Quietest now, until noon');
    // Half an hour of it left is no longer worth setting out for.
    expect(at('16:30').summary).toBe('Quietest 1:30 to 2:30 PM');
  });

  test('a picked time does not move', () => expect(bestTime(points, null).slots).toHaveLength(8));

  test('an answer that has run out says nothing about now', () => {
    expect(at('20:00')).toEqual({ slots: [], best: null, summary: 'No estimate for the rest of the day' });
  });
});

describe('bestTime summary', () => {
  test('the stretch near the top of the day', () => {
    expect(summary(AT_1037, [50, 45, 40, 60, 91, 95, 96, 94, 70])).toBe('Quietest 12:30 to 2:30 PM');
    expect(marked(AT_1037, [50, 45, 40, 60, 91, 95, 96, 94, 70])).toBe('12:30 to 2:30 PM');
  });

  test('a stretch that has already begun, said for now or for the picked time', () => {
    const percents = [100, 100, 99, 60, 55, 60, 100, 100];
    expect(summary(AT_1037, percents)).toBe('Quietest now, until noon');
    expect(bestTime(forecast(AT_1037, percents), null).summary).toBe('Quietest 10:30 AM to noon');
  });

  test('the sooner of two equally good stretches', () => expect(marked(AT_1037, [40, 97, 98, 50, 100, 100, 100, 100])).toBe('11 AM to noon'));

  test('a lone good half hour loses to a stretch that lasts', () => expect(marked(AT_1037, [98, 46, 39, 63, 94, 97, 98])).toBe('12:30 to 2 PM'));

  test('a lone half hour is all there is', () => expect(marked(AT_1900, [24, 45, 65, 97])).toBe('8:30 to 9 PM'));

  test('says so when even the best is tight', () => expect(summary(AT_1037, [5, 5, 20, 24, 8])).toBe('Quietest 11:30 AM to 12:30 PM, but still tight'));

  test('nothing to choose between: one plain line and nothing marked', () => {
    const cases: [number[], string][] = [
      [[100, 72, 88, 100], 'Lots of space for the rest of the day'],
      [[50, 52, 48], 'Some space for the rest of the day'],
      [[24, 24, 22], 'Tight for the rest of the day'],
      [[2, 14, 0], 'Packed for the rest of the day'],
    ];
    for (const [percents, text] of cases) {
      expect(summary(AT_1900, percents)).toBe(text);
      expect(marked(AT_1900, percents)).toBeNull();
    }
  });

  test('says when it is closed in the middle of it', () => {
    expect(summary(AT_1037, [90, 95, null, null, 90, 95])).toBe('Lots of space for the rest of the day, but closed 11:30 AM to 12:30 PM');
    expect(summary(AT_1037, [20, null, null, 95, 95])).toBe('Quietest noon to 1 PM');
  });

  test('a place still to open has all of it ahead', () => expect(summary(AT_1037, [null, 80, 90, 85])).toBe('Lots of space once it opens'));

  test('no bars to draw: closed, or no estimate', () => {
    expect(live(AT_1900, [null, null])).toEqual({ slots: [], best: null, summary: 'Closed for the rest of the day' });
    const unknown = forecast(AT_1900, [null]).map(p => ({ ...p, label: 'Unknown' }));
    expect(bestTime(unknown, null).summary).toBe('No estimate for the rest of the day');
    expect(bestTime([], null).summary).toBe('No estimate for the rest of the day');
  });

  test('a label it does not know draws as Unknown', () => {
    expect(bestTime([{ at: AT_1900, percent: 50, label: 'Busy' }], null).slots[0].label).toBe('Unknown');
  });
});

describe('spokenStrip', () => {
  test('the day in words, one stretch per status', () => {
    const { slots } = live(AT_1037, [90, 80, 60, 50, 20, null, 75]);
    expect(spokenStrip(slots)).toBe('Lots of space 10:30 to 11:30 AM, some space 11:30 AM to 12:30 PM, tight 12:30 to 1 PM, closed 1 to 1:30 PM, lots of space 1:30 to 2 PM');
  });
});

describe('hourTicks', () => {
  const ticks = (from: string, n: number) => hourTicks(live(from, Array<number>(n).fill(50)).slots);

  test('a normal day: whole hours, every three', () => {
    expect(ticks(AT_1037, 25)).toEqual([
      { index: 3, text: 'noon' },
      { index: 9, text: '3 PM' },
      { index: 15, text: '6 PM' },
    ]);
  });

  test('never closer than a label is wide, and never past the right edge', () => {
    for (let n = 1; n <= 48; n++) {
      const pitch = Math.min(258 / n, 22); // bars of at most 20px, 2px apart, in 256px
      const at = ticks('2026-12-16T11:07:00Z', n).map(t => t.index * pitch); // 6:07 AM
      expect(at.length, `${n} half hours`).toBeGreaterThan(0);
      for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1], `${n} half hours`).toBeGreaterThanOrEqual(56);
      expect(at[at.length - 1] + 50, `${n} half hours`).toBeLessThanOrEqual(256);
    }
  });

  test('a strip too short to hold a whole hour names its start', () => expect(ticks('2026-12-17T03:30:00Z', 1)).toEqual([{ index: 0, text: '10:30 PM' }]));
});

describe('bestTimeTitle', () => {
  const now = new Date('2026-12-16T15:37:00Z');
  test('today, tomorrow or the day', () => {
    expect(bestTimeTitle(null, now)).toBe('Best time today');
    expect(bestTimeTitle('2026-12-16T19:00', now)).toBe('Best time today');
    expect(bestTimeTitle('2026-12-17T10:00', now)).toBe('Best time tomorrow');
    expect(bestTimeTitle('2027-01-04T07:30', now)).toBe('Best time on Mon, Jan 4');
    expect(bestTimeTitle('2026-12-15T10:00', now)).toBe('Best time on Tue, Dec 15');
  });
  test('the day is Toronto’s', () => expect(bestTimeTitle('2026-12-18T03:00:00Z', now)).toBe('Best time tomorrow'));
});
