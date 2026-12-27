import { describe, expect, test } from 'vitest';
import { goodToKnow, joinNames } from '@/components/panel/spotFacts';
import { BUILDINGS } from '@/data/buildings';
import { SPOTS } from '@/data/spots';
import type { Building, Spot } from '@/lib/types';

const building = (id: string): Building => BUILDINGS.find(b => b.id === id)!;
const spotsOf = (id: string) => SPOTS.filter(s => s.buildingId === id && s.kind !== 'bookable-room');

const spot = (over: Partial<Spot> = {}): Spot => ({
  id: 'x',
  name: 'Hall Lounge',
  buildingId: 'hall',
  floor: 'Main',
  kind: 'informal',
  seats: 40,
  seatsSource: 'estimated',
  noise: 'quiet',
  amenities: [],
  profile: 'faculty-lounge',
  confidence: 'low',
  ...over,
});
const only = (over: Partial<Spot>) => goodToKnow([spot(over)], { name: 'Hall' })[0].facts;

describe('joinNames', () => {
  test('says a shared name once when only the number changes', () => {
    expect(joinNames(['Stacks 1', 'Stacks 5', 'Stacks 6'])).toBe('Stacks 1, 5 and 6');
    expect(joinNames(['Stacks 2', 'Stacks 3'])).toBe('Stacks 2 and 3');
  });
  test('lists other names in full', () => {
    expect(joinNames(['Main Floor'])).toBe('Main Floor');
    expect(joinNames(['Main Floor', 'Mezzanine'])).toBe('Main Floor and Mezzanine');
    expect(joinNames(['Stacks 1', 'Mezzanine', 'Room 4'])).toBe('Stacks 1, Mezzanine and Room 4');
  });
});

describe('goodToKnow facts', () => {
  test('noise and seats, with a guess called a guess', () => {
    expect(only({ noise: 'silent', seats: 450, seatsSource: 'official', name: 'Main Floor' })).toBe('Silent, 450 seats.');
    expect(only({ noise: 'social', name: 'Main Floor' })).toBe('Talking is fine, about 40 seats.');
  });

  test('says which floor, unless the name already does', () => {
    const floors: [string, string][] = [
      ['Main', 'on the main floor'],
      ['2nd', 'on the 2nd floor'],
      ['Basement', 'in the basement'],
      ['Lower level', 'on the lower level'],
      ['Mezzanine', 'on the mezzanine'],
      ['Lower Ground', 'on the lower ground floor'],
    ];
    for (const [floor, text] of floors) expect(only({ floor })).toBe(`Quiet, about 40 seats ${text}.`);
    expect(only({ floor: '3rd', name: 'Hall 3rd Floor' })).toBe('Quiet, about 40 seats.');
  });

  test('what is there, in one sentence and without saying it twice', () => {
    expect(only({ amenities: ['outlets', 'food-allowed'], vibe: ['group-friendly'], gem: true })).toBe(
      'Quiet, about 40 seats on the main floor. Outlets, food allowed, good for groups, lesser known.',
    );
    expect(only({ amenities: ['natural-light'], vibe: ['sunny', 'food-nearby'] })).toBe('Quiet, about 40 seats on the main floor. Natural light, food nearby.');
  });
});

describe('goodToKnow', () => {
  test('spots with the same facts and tip are told once', () => {
    const names = goodToKnow(spotsOf('taylor'), building('taylor')).map(e => e.name);
    expect(names).toEqual(['Lower Ground', 'Ground Floor', 'Main Floor', 'Stacks 1', 'Stacks 2 and 4', 'Stacks 3', 'Stacks 5 and 6']);
  });

  test('names drop the building the reader is already in', () => {
    expect(goodToKnow(spotsOf('weldon'), building('weldon')).map(e => e.name)[0]).toBe('Ground Floor');
  });

  test('a spot named after its whole building needs no name', () => {
    expect(goodToKnow(spotsOf('law'), building('law'))[0].name).toBeNull();
  });

  test("a name that only repeats the building's gives no heading", () => {
    expect(goodToKnow(spotsOf('education'), building('education')).map(e => e.name)).toEqual([null]);
    expect(goodToKnow(spotsOf('huron'), building('huron')).map(e => e.name)).toEqual([null, 'Upper Stacks']);
  });

  test('floors of one library keep their headings', () => {
    expect(goodToKnow(spotsOf('business'), building('business')).map(e => e.name)).toEqual(['Main Floor', 'Mezzanine']);
  });

  test('rooms that have to be booked come with the page for that', () => {
    const rooms = goodToKnow(spotsOf('ssc'), building('ssc')).filter(e => e.bookAt);
    expect(rooms.flatMap(e => e.ids)).toEqual(expect.arrayContaining(['ssc-group-rooms', 'ssc-anthropology', 'ssc-grad-rooms']));
    expect(rooms.every(e => e.bookAt!.startsWith('https://calendar.lib.uwo.ca/reserve/'))).toBe(true);
  });

  test('every spot is told, in plain words, exactly once', () => {
    for (const b of BUILDINGS) {
      const spots = spotsOf(b.id);
      const told = goodToKnow(spots, b);
      expect(told.flatMap(e => e.ids).sort()).toEqual(spots.map(s => s.id).sort());
      for (const e of told) expect(`${e.name ?? ''} ${e.facts}`).not.toMatch(/undefined|null|·|[a-z]-(allowed|light|friendly|nearby|night)/);
    }
  });
});
