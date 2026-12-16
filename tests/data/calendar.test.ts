import { describe, expect, test } from 'vitest';
import { ACADEMIC_CALENDAR, HOLIDAYS } from '@/data/calendar';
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
  test('key phases are present', () => {
    const phases = new Set(ACADEMIC_CALENDAR.map((r) => r.phase));
    for (const p of ['term-start', 'midterms', 'reading-week', 'exam-eve', 'final-exams', 'holiday-closure', 'summer']) {
      expect(phases.has(p as never)).toBe(true);
    }
  });
});

describe('HOLIDAYS', () => {
  test('every entry is a valid ISO date', () => {
    for (const h of HOLIDAYS) {
      expect(h).toMatch(ISO);
      expect(new Date(`${h}T00:00:00Z`).toISOString().slice(0, 10)).toBe(h);
    }
  });
});
