import { describe, expect, test } from 'vitest';
import { PHASE_LABEL, phaseAt } from '@/lib/phase';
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

describe('PHASE_LABEL', () => {
  test('labels', () => {
    expect(PHASE_LABEL['final-exams']).toBe('Exam season');
    expect(PHASE_LABEL.regular).toBeNull();
    expect(PHASE_LABEL.summer).toBeTruthy();
  });
});
