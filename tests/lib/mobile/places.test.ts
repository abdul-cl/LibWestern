import { describe, expect, test } from 'vitest';
import type { BuildingSummary } from '@/lib/map/buildings';
import { hoursLine } from '@/lib/map/panel';
import { listSubtitle, matchesQuery, normalizeText, rankPlaces } from '@/lib/mobile/places';

function summary(name: string, label: string, percent: number | null, spotNames: string[] = []): BuildingSummary {
  return {
    buildingId: name,
    name,
    best: { label, percent },
    views: spotNames.map(n => ({ spot: { name: n } })),
  } as unknown as BuildingSummary;
}

describe('rankPlaces', () => {
  test('percent descending, then unknown by name, then closed by name', () => {
    const list = [
      summary('A', 'Closed', null),
      summary('B', 'Tight', 40),
      summary('C', 'Unknown', null),
      summary('D', 'Lots of space', 90),
      summary('A2', 'Tight', 40),
    ];
    expect(rankPlaces(list).map(s => s.name)).toEqual(['D', 'A2', 'B', 'C', 'A']);
  });
  test('accepts any iterable and does not mutate the source', () => {
    const m = new Map([['x', summary('X', 'Tight', 10)], ['y', summary('Y', 'Tight', 20)]]);
    expect(rankPlaces(m.values()).map(s => s.name)).toEqual(['Y', 'X']);
  });
});

describe('normalizeText', () => {
  test('lowercases, strips diacritics and punctuation, and spells out &', () => {
    expect(normalizeText('École  D.B. Weldon & Co')).toBe('ecole db weldon and co');
  });
});

describe('matchesQuery', () => {
  const weldon = summary('D.B. Weldon Library', 'Tight', 40);
  const taylor = summary('Allyn & Betty Taylor Library', 'Tight', 40);
  test('prefix of a word', () => expect(matchesQuery(weldon, 'weld')).toBe(true));
  test('several words', () => expect(matchesQuery(taylor, 'taylor lib')).toBe(true));
  test('word order is free', () => expect(matchesQuery(weldon, 'library weldon')).toBe(true));
  test('prefixes only', () => expect(matchesQuery(weldon, 'eldon')).toBe(false));
  test('spot names count', () => expect(matchesQuery(summary('Somewhere', 'Tight', 1, ['Mezzanine']), 'mezz')).toBe(true));
  test('empty queries match everything', () => {
    expect(matchesQuery(weldon, '')).toBe(true);
    expect(matchesQuery(weldon, '  ')).toBe(true);
  });
});

describe('listSubtitle', () => {
  test('now', () => expect(listSubtitle(null)).toBe('Seat chances right now'));
  test('a picked Toronto time, with plain spaces', () => {
    const s = listSubtitle('2026-12-18T15:00');
    expect(s).toBe('Seat chances for Fri, Dec 18, 3:00 PM');
    expect(s).not.toMatch(/[\u202f\u00a0]/);
  });
});

describe('hoursLine separator', () => {
  const now = new Date('2026-12-17T15:00:00Z');
  const closed = { status: 'closed' as const, opensAt: '2026-12-17T22:00:00Z' };
  test('phone rows pass a comma and get no dot', () => {
    const s = hoursLine(closed, now, ', ');
    expect(s).toBe('Closed, opens 5:00 PM');
    expect(s).not.toContain('·');
  });
  test('the default is unchanged', () => expect(hoursLine(closed, now)).toBe('Closed · opens 5:00 PM'));
});
