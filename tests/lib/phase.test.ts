import { describe, expect, test } from 'vitest';
import { PHASE_LABEL, phaseAt, weekOfClasses } from '@/lib/phase';
import type { PhaseRange } from '@/lib/types';

const cal: readonly PhaseRange[] = [
  { phase: 'final-exams', start: '2026-12-09', end: '2026-12-22' },
];

describe('phaseAt', () => {
  test('matches inside the range', () => {
    expect(phaseAt('2026-12-16', cal)).toBe('final-exams');
  });
  test('start and end are inclusive', () => {
    expect(phaseAt('2026-12-09', cal)).toBe('final-exams');
    expect(phaseAt('2026-12-22', cal)).toBe('final-exams');
  });
  test('falls back to regular outside every range', () => {
    expect(phaseAt('2026-12-08', cal)).toBe('regular');
    expect(phaseAt('2026-12-23', cal)).toBe('regular');
  });
  test('first matching range wins', () => {
    const overlap: readonly PhaseRange[] = [
      { phase: 'midterms', start: '2026-10-01', end: '2026-10-10' },
      { phase: 'summer', start: '2026-10-05', end: '2026-10-20' },
    ];
    expect(phaseAt('2026-10-07', overlap)).toBe('midterms');
  });
  test('defaults to the real academic calendar', () => {
    expect(phaseAt('2026-12-16')).toBe('final-exams');
  });
});

describe('weekOfClasses', () => {
  test('counts from the week the term begins in, Monday to Sunday', () => {
    expect(weekOfClasses('2027-01-04')).toBe(1); // a Monday
    expect(weekOfClasses('2027-01-10')).toBe(1);
    expect(weekOfClasses('2027-01-11')).toBe(2);
    expect(weekOfClasses('2027-01-21')).toBe(3);
    expect(weekOfClasses('2026-09-09')).toBe(1); // a Wednesday
    expect(weekOfClasses('2026-09-13')).toBe(1);
    expect(weekOfClasses('2026-09-14')).toBe(2);
  });
  test('is not known between terms', () => {
    for (const d of ['2026-09-08', '2026-12-10', '2027-01-03', '2027-04-10', '2027-07-01']) expect(weekOfClasses(d), d).toBeUndefined();
  });
});

describe('PHASE_LABEL', () => {
  test('labels', () => {
    expect(PHASE_LABEL['final-exams']).toBe('Exam season');
    expect(PHASE_LABEL.regular).toBeNull();
    expect(PHASE_LABEL.summer).toBeTruthy();
  });
});
