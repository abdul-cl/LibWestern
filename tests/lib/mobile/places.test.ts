import { describe, expect, test } from 'vitest';
import type { BuildingSummary } from '@/lib/map/buildings';
import { hoursLine } from '@/lib/map/panel';
import { listSubtitle, matchesQuery, normalizeText, placeFacts, placeRows, rankPlaces } from '@/lib/mobile/places';

function summary(name: string, label: string, percent: number | null, spotNames: string[] = []): BuildingSummary {
  return {
    buildingId: name,
    name,
    best: { label, percent },
    hours: { status: 'open' },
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
  test('of equal chances, the emptier place comes first', () => {
    const at = (name: string, taken: number) => ({ ...summary(name, 'Lots of space', 90), best: { label: 'Lots of space', percent: 90, taken } }) as BuildingSummary;
    expect(rankPlaces([at('A', 0.56), at('B', 0.52), at('C', 0.56)]).map(s => s.name)).toEqual(['B', 'A', 'C']);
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
  test('with everything closed there are no chances to announce', () => {
    expect(listSubtitle(null, true)).toBe('Nothing looks open right now');
    expect(listSubtitle('2026-12-25T10:30', true)).toBe('Nothing looks open on Fri, Dec 25 at 10:30 AM');
  });
  test('a picked Toronto time, with plain spaces', () => {
    const s = listSubtitle('2026-12-18T15:00');
    expect(s).toBe('Seat chances for Fri, Dec 18 at 3 PM');
    expect(s).not.toMatch(/[\u202f\u00a0]/);
  });
});

describe('hoursLine', () => {
  test('joins closed and the opening time with a comma', () => {
    const now = new Date('2026-12-17T15:00:00Z');
    expect(hoursLine({ status: 'closed', opensAt: '2026-12-17T22:00:00Z' }, now)).toBe('Closed, opens 5 PM');
  });
});

/** A summary with the fields a row reads; `extra` overrides them. */
function place(buildingId: string, name: string, best: object, extra: object = {}): BuildingSummary {
  return { buildingId, name, best, hours: best, views: [], ...extra } as unknown as BuildingSummary;
}

describe('matchesQuery: names students use', () => {
  const at = (id: string, name: string, shortName?: string) => place(id, name, { label: 'Tight', percent: 1 }, { shortName });
  test('the short name matches', () => expect(matchesQuery(at('x', 'Official Hall', 'Nickname'), 'nick')).toBe(true));
  test('the official name still matches beside a short one', () => expect(matchesQuery(at('x', 'Official Hall', 'Nickname'), 'offic')).toBe(true));
  test.each([
    ['ivey', 'Richard Ivey Building', 'business library'],
    ['ivey', 'Richard Ivey Building', 'bud'],
    ['law', 'John and Dotsa Bitove Family Law Library', 'law'],
    ['music', 'Music Library (Talbot College)', 'music'],
    ['rec-centre', 'Western Student Recreation Centre', 'gym'],
    ['ucc', 'University Community Centre (UCC)', 'student centre'],
    ['nsc', 'Natural Sciences Centre', 'nat sci'],
    ['weldon', 'D.B. Weldon Library', 'dbw'],
  ])('%s is found by "%s"', (id, name, query) => expect(matchesQuery(at(id, name), query)).toBe(true));
  test('another building is not', () => expect(matchesQuery(at('music', 'Music Library (Talbot College)'), 'ivey')).toBe(false));
});

describe('rankPlaces by the name shown', () => {
  test('equal chances go by short name', () => {
    const list = [
      place('a', 'Allyn & Betty Taylor Library', { label: 'Tight', percent: 40 }, { shortName: 'Taylor' }),
      place('b', 'John Law Library', { label: 'Tight', percent: 40 }, { shortName: 'Law Library' }),
    ];
    expect(rankPlaces(list).map(s => s.buildingId)).toEqual(['b', 'a']);
  });
});

describe('placeRows', () => {
  const now = new Date('2026-12-17T15:00:00Z'); // 10 AM in Toronto
  const open = { status: 'open', label: 'Some space', percent: 61.6, closesAt: '2026-12-18T02:00:00Z' };
  const shut = { status: 'closed', label: 'Closed', percent: null, opensAt: '2026-12-17T22:00:00Z' };

  test('the short name, its hours, and chance and word from the best estimate', () => {
    const [row] = placeRows([place('weldon', 'D.B. Weldon Library', open, { shortName: 'Weldon' })], null, now);
    expect(row).toMatchObject({ id: 'weldon', name: 'Weldon', hours: 'Open until 9 PM', label: 'Some space', percent: 62 });
    expect(row.spoken).toBe('Weldon, Open until 9 PM, 62% Some space');
  });
  test('a closed place says Closed once', () => {
    const [row] = placeRows([place('x', 'Hall', shut)], null, now);
    expect(row.spoken).toBe('Hall, Closed, opens 5 PM');
    const [guess] = placeRows([place('x', 'Hall', { ...shut, confidence: 'low' })], null, now);
    expect(guess.spoken).toBe('Hall, Probably closed, opens 5 PM');
  });
  test('closed with no next opening', () => {
    const [row] = placeRows([place('x', 'Hall', { status: 'closed', label: 'Closed', percent: null })], null, now);
    expect(row.spoken).toBe('Hall, Closed');
  });
  test('no estimate', () => {
    const [row] = placeRows([place('x', 'Hall', { status: 'unknown-hours', label: 'Unknown', percent: null })], null, now);
    expect(row.spoken).toBe('Hall, Hours unknown, no seat estimate');
  });
  test('rows come ranked', () => {
    expect(placeRows([place('c', 'C', shut), place('o', 'O', open)], null, now).map(r => r.id)).toEqual(['o', 'c']);
  });
});

describe('a place kept for some students', () => {
  const lounge = { ...summary('Lounge', 'Lots of space', 90), keptFor: { who: 'Computer Science students' } } as BuildingSummary;
  const views = [{ spot: { name: 'Room 325', onlyFor: 'Computer Science students', access: { programs: ['computer-science'] } } }] as unknown as BuildingSummary['views'];

  test('comes after those with no estimate and before the closed ones, whatever its own chance is', () => {
    expect(rankPlaces([summary('Shut', 'Closed', null), lounge, summary('None', 'Unknown', null), summary('Full', 'Tight', 3)]).map(s => s.name)).toEqual(['Full', 'None', 'Lounge', 'Shut']);
  });

  test('says who it is for in place of the chance', () => {
    const [row] = placeRows([lounge], null);
    expect(row).toMatchObject({ percent: null, label: 'Unknown', keptFor: { who: 'Computer Science students' } });
    expect(row.spoken).toContain('only for Computer Science students');
    expect(row.spoken).not.toContain('%');
  });

  test('is found by who it is for, and by what they call themselves', () => {
    for (const query of ['computer science', 'cs', '325']) expect(matchesQuery({ ...lounge, views }, query), query).toBe(true);
    expect(matchesQuery({ ...lounge, views }, 'law')).toBe(false);
  });
});

describe('placeFacts', () => {
  test('hours as seen at the picked time, and the rounded chance', () => {
    const best = { status: 'open', label: 'Tight', percent: 30.4, closesAt: '2026-12-19T02:00:00Z' };
    expect(placeFacts(place('x', 'Hall', best), '2026-12-18T15:00')).toEqual({ hours: 'Open until 9 PM', label: 'Tight', percent: 30 });
  });
});
