import { afterEach, describe, expect, test, vi } from 'vitest';
import { alternativesFor, asciiSpaces, recommend, walkMinutes, type Candidate } from '@/lib/recommend';
import type { Building, Estimate, Label, LatLng, Spot } from '@/lib/types';
import type { RoomStatus } from '@/lib/libcal/grid';

const WELDON: LatLng = { lat: 43.007832, lng: -81.275514 };
const TAYLOR: LatLng = { lat: 43.011119, lng: -81.273465 };

function building(id: string, coords: LatLng, isLibrary = false): Building {
  return { id, name: id, coords, hours: { source: 'static', scheduleId: 'x' }, isLibrary };
}

function spot(id: string, buildingId: string, over: Partial<Spot> = {}): Spot {
  return {
    id,
    name: id,
    buildingId,
    floor: '1',
    kind: 'informal',
    seats: 20,
    seatsSource: 'estimated',
    noise: 'quiet',
    amenities: [],
    profile: 'faculty-lounge',
    confidence: 'high',
    ...over,
  };
}

const LABELS: [number, Label][] = [
  [70, 'Lots of space'],
  [40, 'Some space'],
  [15, 'Tight'],
  [0, 'Very unlikely'],
];

function est(percent: number | null, over: Partial<Estimate> = {}): Estimate {
  const label = LABELS.find(([min]) => (percent ?? -1) >= min)?.[1] ?? 'Unknown';
  return { status: 'open', percent, label, confidence: 'high', why: [], ...over };
}

function room(over: Partial<RoomStatus> = {}): RoomStatus {
  return {
    eid: 1,
    lid: 1,
    name: 'Room',
    capacity: 6,
    freeNow: true,
    freeUntil: '2026-12-16T20:00:00.000Z', // 3 PM Toronto (EST)
    nextFreeAt: null,
    freeBlocks: [],
    bookUrl: 'https://example.test',
    ...over,
  };
}

function cand(id: string, bId: string, percent: number | null, over: { spot?: Partial<Spot>; est?: Partial<Estimate>; b?: Building; room?: RoomStatus } = {}): Candidate {
  return {
    spot: spot(id, bId, over.spot),
    building: over.b ?? building(bId, TAYLOR),
    estimate: est(percent, over.est),
    room: over.room,
  };
}

describe('asciiSpaces', () => {
  test('replaces narrow and non-breaking spaces with plain spaces', () => {
    expect(asciiSpaces('3\u202fPM')).toBe('3 PM');
    expect(asciiSpaces('3\u00a0PM')).toBe('3 PM');
    expect(asciiSpaces('3 PM')).toBe('3 PM');
  });
});

describe('walkMinutes', () => {
  test('Weldon to Taylor is 7 minutes', () => {
    expect(walkMinutes(WELDON, TAYLOR)).toBe(7);
  });
  test('minimum is 1', () => {
    expect(walkMinutes(WELDON, WELDON)).toBe(1);
  });
});

describe('recommend', () => {
  test('closed and very-unlikely candidates are excluded; all closed → []', () => {
    const closed = [
      cand('a', 'b1', null, { est: { status: 'closed', label: 'Closed' } }),
      cand('b', 'b2', null, { est: { status: 'closed', label: 'Closed' } }),
    ];
    expect(recommend(closed, {})).toEqual([]);

    const mixed = [
      cand('open', 'b1', 80),
      cand('closed', 'b2', 80, { est: { status: 'closed', label: 'Closed' } }),
      cand('unlikely', 'b3', 10),
      cand('unknown', 'b4', null),
    ];
    expect(recommend(mixed, {}).map(r => r.spotId)).toEqual(['open']);
  });

  test('unknown-hours with a percent stays eligible', () => {
    const c = cand('a', 'b1', 60, { est: { status: 'unknown-hours' } });
    expect(recommend([c], {}).map(r => r.spotId)).toEqual(['a']);
  });

  test('noLibraries drops library buildings', () => {
    const lib = cand('lib', 'L', 90, { b: building('L', TAYLOR, true) });
    const other = cand('other', 'O', 50);
    expect(recommend([lib, other], { noLibraries: true }).map(r => r.spotId)).toEqual(['other']);
    expect(recommend([lib, other], {}).map(r => r.spotId)).toEqual(['lib', 'other']);
  });

  test('outlets and food filters', () => {
    const a = cand('a', 'b1', 80, { spot: { amenities: ['outlets'] } });
    const b = cand('b', 'b2', 80, { spot: { amenities: ['food-allowed'] } });
    expect(recommend([a, b], { outlets: true }).map(r => r.spotId)).toEqual(['a']);
    expect(recommend([a, b], { food: true }).map(r => r.spotId)).toEqual(['b']);
  });

  test('group of 4 prefers a free 6-seat bookable room over a quiet lounge; excludes silent spots', () => {
    const lounge = cand('lounge', 'b1', 85, { spot: { noise: 'quiet' } });
    const bookable = cand('room', 'b2', 70, { spot: { kind: 'bookable-room', noise: 'quiet' }, room: room({ capacity: 6 }) });
    const silent = cand('silent', 'b3', 99, { spot: { noise: 'silent' } });
    const small = cand('small', 'b4', 99, { spot: { kind: 'bookable-room' }, room: room({ capacity: 3 }) });
    const busy = cand('busy', 'b5', 99, { spot: { kind: 'bookable-room' }, room: room({ freeNow: false }) });
    const norm = cand('norm', 'b6', 99, { spot: { kind: 'bookable-room' } });
    const tiny = cand('tiny', 'b7', 99, { spot: { groupMax: 2 } });
    const out = recommend([lounge, bookable, silent, small, busy, norm, tiny], { group: 4 });
    expect(out.map(r => r.spotId)).toEqual(['room', 'lounge']);
  });

  test('group asking for silent noise still gets non-silent candidates (query noise only affects score)', () => {
    const quiet = cand('quiet', 'b1', 80, { spot: { noise: 'quiet' } });
    const silent = cand('silent', 'b2', 99, { spot: { noise: 'silent' } });
    expect(recommend([quiet, silent], { group: 4, noise: 'silent' }).map(r => r.spotId)).toEqual(['quiet']);
  });

  test('gem boost breaks a near-tie', () => {
    const plain = cand('plain', 'b1', 60);
    const gem = cand('gem', 'b2', 55, { spot: { gem: true } });
    expect(recommend([plain, gem], {}).map(r => r.spotId)).toEqual(['gem', 'plain']);
  });

  test('score uses confidence, walk and noise terms; no walk without from', () => {
    const c = cand('a', 'b1', 80, { spot: { noise: 'quiet' }, est: { confidence: 'medium' } });
    const [r] = recommend([c], {});
    expect(r.walkMinutes).toBeNull();
    expect(r.score).toBeCloseTo(0.8 * 0.85);
    const [w] = recommend([c], { from: WELDON, noise: 'quiet' });
    expect(w.walkMinutes).toBe(7);
    expect(w.score).toBeCloseTo(0.8 * 0.85 - 0.02 * 7 + 0.15);
    const [o] = recommend([c], { noise: 'social' });
    expect(o.score).toBeCloseTo(0.8 * 0.85); // quiet vs social: neither match nor opposite
    const [p] = recommend([cand('s', 'b1', 80, { spot: { noise: 'silent' } })], { noise: 'social' });
    expect(p.score).toBeCloseTo(0.8 - 0.3);
  });

  test('names the place and its building, so nobody needs the catalogue to show it', () => {
    const c = cand('taylor-3', 'taylor', 80, { spot: { name: 'Taylor Stacks 3' } });
    expect(recommend([c], {})[0]).toMatchObject({ spotId: 'taylor-3', name: 'Taylor Stacks 3', buildingId: 'taylor' });
  });

  test('a place kept for some students is only for them', () => {
    const lounge = { spot: spot('lounge', 'x', { onlyFor: 'Law students', access: { programs: ['law'] } }), building: building('x', WELDON), estimate: est(90) };
    expect(recommend([lounge], {})).toEqual([]);
    expect(recommend([lounge], { me: { programs: new Set(['science']), graduate: false } })).toEqual([]);
    expect(recommend([lounge], { me: { programs: new Set(['law']), graduate: false } }).map(r => r.spotId)).toEqual(['lounge']);
  });

  test('a group size only rules out spots that state a smaller maximum', () => {
    const open = cand('open', 'b1', 80);
    const six = cand('six', 'b2', 80, { spot: { groupMax: 6 } });
    const ids = (group: number) => recommend([open, six], { group }).map(r => r.spotId);
    expect(ids(6)).toEqual(['open', 'six']);
    expect(ids(7)).toEqual(['open']);
    expect(ids(30)).toEqual(['open']);
  });

  test('ties: shorter walk, then id', () => {
    const a = cand('b', 'b1', 50);
    const b = cand('a', 'b2', 50);
    expect(recommend([a, b], {}).map(r => r.spotId)).toEqual(['a', 'b']);
  });

  test('limit defaults to 5, is capped at 20, floors at 1', () => {
    const many = Array.from({ length: 30 }, (_, i) => cand(`s${String(i).padStart(2, '0')}`, `b${i}`, 50));
    expect(recommend(many, {})).toHaveLength(5);
    expect(recommend(many, { limit: 100 })).toHaveLength(20);
    expect(recommend(many, { limit: 0 })).toHaveLength(1);
    expect(recommend(many, { limit: 3 })).toHaveLength(3);
  });
});

describe('reasons', () => {
  const reasonsOf = (c: Candidate) => recommend([c], {})[0].reasons;
  const freeRoom = (over: Partial<RoomStatus> = {}) => cand('r', 'b', 100, { spot: { kind: 'bookable-room', noise: 'social' }, room: room(over) });

  test('the seat chance in the words used everywhere else, then the noise', () => {
    expect(reasonsOf(cand('a', 'b', 80))).toEqual(['lots of space', 'quiet']);
    expect(reasonsOf(cand('a', 'b', 50, { spot: { noise: 'silent' } }))).toEqual(['some space', 'silent']);
    expect(reasonsOf(cand('a', 'b', 20, { spot: { noise: 'social' } }))).toEqual(['tight', 'talking is fine']);
  });

  test('lesser-known places and unknown hours are said last', () => {
    const c = cand('a', 'b', 80, { spot: { gem: true }, est: { status: 'unknown-hours' } });
    expect(reasonsOf(c)).toEqual(['lots of space', 'quiet', 'lesser known', 'hours unknown']);
  });

  test('the walk has its own field and is not repeated', () => {
    const [r] = recommend([cand('a', 'b', 80)], { from: WELDON });
    expect(r.walkMinutes).toBe(7);
    expect(r.reasons.join(' ')).not.toContain('walk');
  });

  test('a free room can be booked until its block ends, in Toronto time', () =>
    expect(reasonsOf(freeRoom())).toEqual(['free to book until 3 PM', 'talking is fine']));

  test('never a room that most people may not book', () =>
    expect(recommend([cand('r', 'b', 100, { spot: { kind: 'bookable-room', onlyFor: 'people with children' }, room: room() })], {})).toEqual([]));

  test('a place for the students of a program is for them, but not one that only some of them may use', () => {
    const place = (some?: true) => cand('r', 'b', 100, { spot: { onlyFor: 'Law students', access: { programs: ['law'], ...(some ? { some } : {}) } } });
    const me = { programs: new Set(['law' as const]), graduate: false };
    expect(recommend([place()], {})).toEqual([]);
    expect(recommend([place()], { me })).toHaveLength(1);
    expect(recommend([place(true)], { me })).toEqual([]);
  });

  test('a room free until closing at midnight', () => expect(reasonsOf(freeRoom({ freeUntil: '2026-12-17T05:00:00.000Z' }))[0]).toBe('free to book until midnight'));

  test('a free room with no known end', () => expect(reasonsOf(freeRoom({ freeUntil: null }))).toEqual(['free to book', 'talking is fine']));

  describe('on a runtime that puts a narrow space before PM', () => {
    afterEach(() => vi.restoreAllMocks());
    test('the time still has a plain one', () => {
      // `format` is a getter that returns the bound function, though its type says method.
      const formatter = Intl.DateTimeFormat.prototype as unknown as { format: object };
      vi.spyOn(formatter, 'format', 'get').mockReturnValue(() => '3\u202fPM');
      expect(reasonsOf(freeRoom())[0]).toBe('free to book until 3 PM');
    });
  });
});

describe('going somewhere else (awayFrom)', () => {
  const inWeldon = (id: string, percent: number, spotOver: Partial<Spot> = {}) => cand(id, 'weldon', percent, { b: building('weldon', WELDON, true), spot: spotOver });

  test('leaves the building out, whatever its spots offer', () => {
    const own = [inWeldon('weldon-4', 99), { ...inWeldon('room', 100, { kind: 'bookable-room' }), room: room() }];
    const out = recommend([...own, cand('taylor-3', 'taylor', 75)], { from: WELDON, awayFrom: 'weldon' });
    expect(out.map(r => r.spotId)).toEqual(['taylor-3']);
  });

  test('offers each other building once, by its best spot, before the limit applies', () => {
    const cands = [cand('t1', 'taylor', 90), cand('t2', 'taylor', 95), cand('t3', 'taylor', 92), cand('u', 'ucc', 80)];
    expect(recommend(cands, { awayFrom: 'weldon', limit: 2 }).map(r => r.spotId)).toEqual(['t2', 'u']);
    expect(recommend(cands, { limit: 2 }).map(r => r.spotId)).toEqual(['t2', 't3']);
  });

  test('buildings that are one place on the map count as one', () => {
    const cands = [cand('ivey-hall', 'ivey', 95), cand('business-main', 'business', 90), cand('law-2', 'law', 80)];
    expect(recommend(cands, { awayFrom: 'business' }).map(r => r.spotId)).toEqual(['law-2']);
    expect(recommend(cands, { awayFrom: 'weldon' }).map(r => r.spotId)).toEqual(['ivey-hall', 'law-2']);
  });

  test('never sends anyone somewhere tight', () => {
    expect(recommend([cand('tight', 'ucc', 20), cand('ok', 'taylor', 45)], { awayFrom: 'weldon' }).map(r => r.spotId)).toEqual(['ok']);
  });
});

describe('alternativesFor', () => {
  const origin = cand('packed', 'B', 5, { b: building('B', WELDON, true) });
  const sameBuilding = cand('floor2', 'B', 90, { b: building('B', WELDON, true) });
  const near = (id: string, p: number) => cand(id, `b-${id}`, p, { b: building(`b-${id}`, TAYLOR) });

  test('excludes the spot itself and same-building floors and returns <= 3', () => {
    const cands = [origin, sameBuilding, near('a', 90), near('b', 80), near('c', 75), near('d', 72), near('e', 71)];
    const out = alternativesFor('packed', cands);
    expect(out).toHaveLength(3);
    const ids = out.map(r => r.spotId);
    expect(ids).not.toContain('packed');
    expect(ids).not.toContain('floor2');
    expect(out.every(r => r.walkMinutes === 7)).toBe(true);
  });

  test('only Lots of space or Some space; never closed', () => {
    const cands = [
      origin,
      near('tight', 20),
      cand('closed', 'bc', null, { est: { status: 'closed', label: 'Closed' } }),
      near('ok', 50),
    ];
    expect(alternativesFor('packed', cands).map(r => r.spotId)).toEqual(['ok']);
  });

  test('three different buildings, not three rooms of the nearest one', () => {
    const rooms = ['r1', 'r2', 'r3'].map(id => cand(id, 'b-near', 100, { spot: { kind: 'bookable-room' }, room: room() }));
    expect(alternativesFor('packed', [origin, ...rooms, near('a', 80), near('b', 75)]).map(r => r.buildingId)).toEqual(['b-near', 'b-a', 'b-b']);
  });

  test('uses spot coords over building coords for the origin', () => {
    const o = cand('o', 'B', 5, { b: building('B', WELDON), spot: { coords: TAYLOR } });
    const out = alternativesFor('o', [o, cand('x', 'X', 80, { b: building('X', TAYLOR) })]);
    expect(out[0].walkMinutes).toBe(1);
  });

  test('unknown spot → [], all closed → []', () => {
    expect(alternativesFor('nope', [origin])).toEqual([]);
    const closed = cand('c', 'C', null, { est: { status: 'closed', label: 'Closed' } });
    expect(alternativesFor('packed', [origin, closed])).toEqual([]);
  });
});
