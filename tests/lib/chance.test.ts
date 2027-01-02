import { describe, expect, test } from 'vitest';
import { chanceAt, logistic, logit, shownChance } from '@/lib/estimate/chance';

/** The share of seats taken on average at an hour of the week, and how often less than 90% were. At single desks. */
const COUNTED: [string, number, [taken: number, room: number][]][] = [
  // By hand, by the staff of the libraries: 39,047 counts on 1,128 days.
  ['Karlsruhe', 10, [[0.45, 0.98], [0.55, 0.94], [0.65, 0.87], [0.72, 0.72], [0.77, 0.67], [0.82, 0.53], [0.88, 0.42], [0.92, 0.24], [0.96, 0.11], [0.99, 0.02]]],
  // By wifi, in 16 reading rooms: 2.7 million readings.
  ['Tübingen', 6, [[0.25, 0.999], [0.35, 0.996], [0.45, 0.98], [0.55, 0.945], [0.647, 0.87], [0.725, 0.777], [0.774, 0.683], [0.825, 0.572], [0.874, 0.431], [0.924, 0.275], [0.966, 0.137]]],
];

describe('chanceAt', () => {
  test.each(COUNTED)('is what was counted in %s, give or take %i points', (_, points, counted) => {
    for (const [taken, room] of counted) expect(Math.abs(chanceAt(taken) - room) * 100, `${taken} taken`).toBeLessThan(points);
  });

  test('is even where a place is usually 86% full, and for a table of your own far sooner', () => {
    expect(chanceAt(0.864)).toBeCloseTo(0.5, 2);
    expect(chanceAt(0.864, 1)).toBeLessThan(0.3);
  });

  test('two thirds taken is no sure thing, and nearly full is nearly hopeless', () => {
    expect(chanceAt(0.68)).toBeLessThan(0.9);
    expect(chanceAt(0.68, 1)).toBeLessThan(0.65);
    expect(chanceAt(0.97)).toBeLessThan(0.15);
  });

  test('tables shared with strangers make it worse wherever there is a crowd, and nothing else does', () => {
    for (const taken of [0.3, 0.5, 0.7, 0.9]) {
      const chances = [0, 0.3, 0.6, 1].map(tables => chanceAt(taken, tables));
      expect(chances).toEqual([...chances].sort((a, b) => b - a));
    }
    expect(chanceAt(0.5) - chanceAt(0.5, 1)).toBeGreaterThan(0.1);
    expect(chanceAt(0.05) - chanceAt(0.05, 1)).toBeLessThan(0.02);
  });

  test('falls all the way from empty to full, without an end that breaks it', () => {
    for (const tables of [0, 0.5, 1]) {
      const chances = [0, 0.02, 0.2, 0.5, 0.7, 0.8, 0.9, 0.95, 0.99, 1].map(taken => chanceAt(taken, tables));
      expect(chances).toEqual([...chances].sort((a, b) => b - a));
      expect(chances.every(c => c > 0 && c < 1)).toBe(true);
    }
  });
});

test('logit and logistic undo each other', () => {
  for (const p of [0.02, 0.3, 0.5, 0.97]) expect(logistic(logit(p))).toBeCloseTo(p, 10);
});

test('a chance is shown in fives, and never as certain', () => {
  expect([0, 0.02, 0.07, 0.376, 0.5, 0.93, 0.98, 1].map(shownChance)).toEqual([5, 5, 5, 40, 50, 95, 95, 95]);
});
