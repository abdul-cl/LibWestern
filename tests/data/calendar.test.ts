import { describe, expect, test } from 'vitest';
import { ACADEMIC_CALENDAR, HOLIDAYS } from '@/data/calendar';
import { PHASE_LABEL } from '@/lib/phase';
import { addDaysISO } from '@/lib/time';

const ISO = /^\d{4}-\d{2}-\d{2}$/;

describe('ACADEMIC_CALENDAR', () => {
  test('ranges are sorted, non-overlapping, and cover 2026-09-01..2027-08-31 with no gaps', () => {
    expect(ACADEMIC_CALENDAR[0].start).toBe('2026-09-01');
    expect(ACADEMIC_CALENDAR[ACADEMIC_CALENDAR.length - 1].end).toBe('2027-08-31');
    ACADEMIC_CALENDAR.forEach((r, i) => {
      expect(r.start).toMatch(ISO);
      expect(r.end).toMatch(ISO);
      expect(r.start <= r.end).toBe(true);
      if (i > 0) expect(r.start).toBe(addDaysISO(ACADEMIC_CALENDAR[i - 1].end, 1));
    });
  });
  test('every phase is used', () => {
    expect(new Set(ACADEMIC_CALENDAR.map((r) => r.phase))).toEqual(new Set(Object.keys(PHASE_LABEL)));
  });
});

describe('HOLIDAYS', () => {
  test('every entry is a valid ISO date', () => {
    for (const h of HOLIDAYS) {
      expect(h).toMatch(ISO);
      expect(new Date(`${h}T00:00:00Z`).toISOString().slice(0, 10)).toBe(h);
    }
  });
  test('entries are unique, sorted and inside the calendar', () => {
    expect(new Set(HOLIDAYS).size).toBe(HOLIDAYS.length);
    expect([...HOLIDAYS].sort()).toEqual([...HOLIDAYS]);
    for (const h of HOLIDAYS) {
      expect(h >= ACADEMIC_CALENDAR[0].start, h).toBe(true);
      expect(h <= ACADEMIC_CALENDAR[ACADEMIC_CALENDAR.length - 1].end, h).toBe(true);
    }
  });
});
