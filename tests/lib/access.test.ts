import { describe, expect, test } from 'vitest';
import { PROGRAMS } from '@/data/programs';
import { SPOTS } from '@/data/spots';
import { ANYONE, isAnyone, isFor, keptFor, type Me, meName, meText, oneOf, readMe } from '@/lib/access';
import type { Access, ProgramId } from '@/lib/types';

const me = (programs: ProgramId[], graduate = false): Me => ({ programs: new Set(programs), graduate });
const kept = (access?: Access, onlyFor = 'some') => ({ onlyFor, access });

describe('whether a place is for someone', () => {
  test('one for everyone is, whoever they are', () => {
    for (const who of [undefined, ANYONE, me(['law'], true)]) expect(isFor({}, who)).toBe(true);
  });

  test('one that is kept for others is not, and nobody is taken to be one of them', () => {
    expect(isFor(kept({ programs: ['law'] }))).toBe(false);
    expect(isFor(kept({ programs: ['law'] }), me(['science']))).toBe(false);
    expect(isFor(kept(undefined), me(['law'], true))).toBe(false);
  });

  test('any one of its programs will do, but the level has to be right too', () => {
    const access: Access = { programs: ['law', 'fims'], level: 'undergraduate' };
    expect(isFor(kept(access), me(['fims', 'science']))).toBe(true);
    expect(isFor(kept(access), me(['fims'], true))).toBe(false);
    expect(isFor(kept({ level: 'graduate' }), me([], true))).toBe(true);
  });
});

describe('who places are kept for', () => {
  test('one group, and what makes someone part of it', () => {
    expect(keptFor([kept({ programs: ['law'] }, 'Law students'), kept({ programs: ['law'] }, 'Law students')])).toEqual({ who: 'Law students', access: { programs: ['law'] } });
  });

  test('several groups are all named, and no single answer makes someone part of them', () => {
    expect(keptFor([kept({ programs: ['law'] }, 'Law students'), kept({ level: 'graduate' }, 'graduate students')])).toEqual({ who: 'Law students or graduate students' });
  });
});

describe('saying "that\'s me"', () => {
  test('adds to what they said before', () => {
    expect(meText(oneOf({ programs: ['law'] }, me(['science'], true)))).toBe('law,science,graduate');
    expect(meText(oneOf({ programs: ['law'], level: 'undergraduate' }, me([], true)))).toBe('law');
    expect(meText(oneOf({ level: 'graduate' }, ANYONE))).toBe('graduate');
  });

  test('of a place that is open to several programs, means the one it is named for', () => {
    expect(meText(oneOf({ programs: ['science', 'computer-science'] }, ANYONE))).toBe('science');
  });
});

describe('as text', () => {
  test('comes back as it was, in one order', () => {
    expect(meText(readMe('graduate,science,law'))).toBe('law,science,graduate');
    expect(meText(ANYONE)).toBe('');
  });

  test('what means nothing is nobody in particular', () => {
    for (const text of [null, undefined, '', 'wizardry', '<script>', 'LAW']) expect(readMe(text)).toBe(ANYONE);
    expect(meText(readMe('wizardry,law'))).toBe('law');
  });
});

test('what they are called, on a chip', () => {
  expect(meName(ANYONE)).toBeNull();
  expect(isAnyone(ANYONE)).toBe(true);
  expect(meName(me(['law']))).toBe('Law');
  expect(meName(me(['law'], true))).toBe('Law, graduate');
  expect(meName(me(['law', 'fims', 'science']))).toBe('3 programs');
  expect(meName(me([], true))).toBe('Graduate student');
  expect(isAnyone(me([], true))).toBe(false);
});

describe('the catalogue', () => {
  test('whoever may use a place that goes by program is named', () => {
    for (const s of SPOTS) if (s.access) expect(s.onlyFor, s.id).toBeTruthy();
  });

  test('every program that can be picked opens a place, and every one that opens a place can be picked', () => {
    const opens = new Set(SPOTS.flatMap(s => s.access?.programs ?? []));
    expect(PROGRAMS.map(p => p.id).sort()).toEqual([...opens].sort());
  });
});
