import { describe, expect, test } from 'vitest';
import { buildPlaces, type Place } from '@/components/spots/places';
import { BUILDINGS } from '@/data/buildings';
import { MAP_ALIASES } from '@/data/campus-overrides';
import type { RoomStatus } from '@/lib/libcal/grid';
import type { HoursMap } from '@/lib/libcal/hours';
import { groupByBuilding } from '@/lib/map/buildings';
import { rankPlaces } from '@/lib/mobile/places';
import { type Deps, getSpotsView, type SpotView } from '@/lib/service';
import type { DayHours, Estimate, Spot } from '@/lib/types';

const at = new Date('2026-12-16T20:00:00Z'); // Wed 3 PM Toronto
const CLOSES = '2026-12-17T04:00:00.000Z'; // 11 PM Toronto
const OPENS = '2026-12-17T12:30:00.000Z'; // Thu 7:30 AM Toronto

const weldon = { id: 'weldon', name: 'D.B. Weldon Library', shortName: 'Weldon' };
const ucc = { id: 'ucc', name: 'University Community Centre (UCC)', shortName: 'UCC' };
const huron = { id: 'huron', name: 'Huron University College Library', shortName: 'Huron' };

function view(building: SpotView['building'], spot: Partial<Spot>, estimate: Partial<Estimate> = {}): SpotView {
  return {
    building,
    hoursConfidence: 'high',
    spot: {
      id: spot.name ?? 'spot',
      name: 'Spot',
      buildingId: building.id,
      floor: 'Main',
      kind: 'library-floor',
      seats: 100,
      seatsSource: 'estimated',
      noise: 'quiet',
      amenities: [],
      profile: 'big-library',
      confidence: 'low',
      coords: { lat: 43, lng: -81 },
      ...spot,
    },
    estimate: { status: 'open', percent: 80, label: 'Lots of space', confidence: 'low', why: [], closesAt: CLOSES, ...estimate },
  };
}

const closed = (why: string[] = [], opensAt?: string): Partial<Estimate> => ({
  status: 'closed',
  percent: null,
  label: 'Closed',
  confidence: 'high',
  why,
  closesAt: undefined,
  opensAt,
});

const room = (eid: number, name: string, estimate: Partial<Estimate>): SpotView =>
  view(weldon, { id: `room-${eid}`, name, kind: 'bookable-room', seats: 6, libcal: { lid: 1349, eid } }, estimate);
const FREE: Partial<Estimate> = { percent: 100, label: 'Lots of space', confidence: 'high' };
const BOOKED: Partial<Estimate> = { percent: 0, label: 'Very unlikely', confidence: 'high' };
const NO_DATA: Partial<Estimate> = { percent: null, label: 'Unknown', why: ["Live bookings aren't available"] };

function status(eid: number, blocks: [string, string][]): [number, RoomStatus] {
  const freeBlocks = blocks.map(([start, end]) => ({ start, end }));
  return [eid, { eid, lid: 1349, name: '', capacity: 6, freeNow: false, freeUntil: null, nextFreeAt: null, freeBlocks, bookUrl: `https://x.test/${eid}` }];
}

const places = (views: SpotView[], rooms: [number, RoomStatus][] = []): Place[] => buildPlaces(views, at, new Map(rooms));
const only = (views: SpotView[], rooms: [number, RoomStatus][] = []): Place => {
  const all = places(views, rooms);
  expect(all).toHaveLength(1);
  return all[0];
};

describe('buildPlaces', () => {
  test('the line has the official name, the best floor and the hours', () => {
    const p = only([
      view(weldon, { id: 'weldon-1', name: 'Weldon Main Floor' }, { percent: 45, label: 'Filling up' }),
      view(weldon, { id: 'weldon-4', name: 'Weldon 4th Floor', floor: '4th', level: 4 }, { percent: 91 }),
    ]);
    expect(p).toMatchObject({ id: 'weldon', name: 'D.B. Weldon Library', open: true, hours: 'Open until 11 PM' });
    expect(p.best).toMatchObject({ percent: 91, label: 'Lots of space' });
  });

  test('best chance first, then no estimate, then closed', () => {
    const named = (id: string) => ({ id, name: id });
    const order = places([
      view(named('shut'), {}, closed([], OPENS)),
      view(named('some'), {}, { percent: 41, label: 'Filling up' }),
      view(named('none'), {}, { percent: null, label: 'Unknown' }),
      view(named('most'), {}, { percent: 97 }),
    ]);
    expect(order.map(p => p.id)).toEqual(['most', 'some', 'none', 'shut']);
  });

  test('buildings that rank the same go by the name shown here, not the short one', () => {
    const named = (name: string, shortName: string) => view({ id: shortName, name, shortName }, {}, closed([], OPENS));
    const order = places([named('D.B. Weldon Library', 'Weldon'), named('Allyn & Betty Taylor Library', 'Taylor'), named('Richard Ivey Building', 'Ivey')]);
    expect(order.map(p => p.name)).toEqual(['Allyn & Betty Taylor Library', 'D.B. Weldon Library', 'Richard Ivey Building']);
  });

  test('unknown hours are not closed', () => {
    const p = only([view(huron, {}, { status: 'unknown-hours', closesAt: undefined })]);
    expect(p).toMatchObject({ open: true, hours: 'Hours unknown' });
  });

  test('a building the map folds into another keeps its own section and hours', () => {
    const ivey = { id: 'ivey', name: 'Richard Ivey Building', shortName: 'Ivey' };
    const business = { id: 'business', name: 'Business Library' };
    const all = places([
      view(business, { id: 'b' }, closed([], OPENS)),
      view(ivey, { id: 'i', name: 'Ivey Atrium', kind: 'informal' }, { percent: 60, label: 'Filling up' }),
    ]);
    expect(all.map(p => [p.id, p.open])).toEqual([['ivey', true], ['business', false]]);
  });

  describe('a closed building', () => {
    test('is its line alone: every row would only repeat "Closed"', () => {
      const p = only([
        view(weldon, { id: 'a' }, closed([], OPENS)),
        room(1, 'Weldon Study Room 1', closed([], OPENS)),
      ]);
      expect(p).toMatchObject({ open: false, floors: [], rooms: null });
      expect(p.hours).toBe('Closed, opens tomorrow 7:30 AM');
    });
    test('says when we can only guess that it is', () => {
      const guess = { ...closed(['Hours are approximate'], OPENS), confidence: 'low' as const };
      expect(only([view(ucc, {}, guess)]).hours).toBe('Probably closed, opens tomorrow 7:30 AM');
    });
    test('gives the reason when there is one', () => {
      expect(only([view(weldon, {}, closed(['Renovation until January']))]).hours).toBe('Closed, renovation until January');
    });
    test('takes its opening time from whichever spot has one', () => {
      const p = only([view(weldon, { id: 'a' }, closed(['Renovation'])), view(weldon, { id: 'b' }, closed([], OPENS))]);
      expect(p.hours).toBe('Closed, opens tomorrow 7:30 AM');
    });
    test('with no opening in sight just says so', () => {
      expect(only([view(ucc, {}, closed())]).hours).toBe('Closed');
    });
  });
});

describe('floors', () => {
  test('top floor first, named in words', () => {
    const at = (floor: string, level?: number) => view(weldon, { id: floor, name: `Weldon ${floor}`, floor, level });
    const p = only([at('Lower Ground', -1), at('Main', 1), at('Mezzanine', 1.5), at('2nd', 2), at('Stacks 3', 4), at('Basement')]);
    expect(p.floors.map(f => f.floor)).toEqual(['Stacks 3', '2nd floor', 'Mezzanine', 'Main floor', 'Lower ground floor', 'Basement']);
  });

  test('two spots on one floor are two rows, the better one first', () => {
    const p = only([
      view(ucc, { id: 'halls', name: 'UCC Lecture Halls', kind: 'informal' }, { percent: 30, label: 'Tight' }),
      view(ucc, { id: 'atrium', name: 'UCC Atrium', kind: 'informal' }, { percent: 70 }),
    ]);
    expect(p.floors.map(f => [f.id, f.floor, f.spot])).toEqual([['atrium', 'Main floor', 'Atrium'], ['halls', 'Main floor', 'Lecture Halls']]);
  });

  test("a spot's own name shows only when it says more than its floor and building", () => {
    const own = (b: SpotView['building'], name: string, floor: string) => only([view(b, { name, floor })]).floors[0].spot;
    expect(own(ucc, 'Mustang Lounge', '2nd')).toBe('Mustang Lounge');
    expect(own(ucc, 'UCC 3rd Floor', '3rd')).toBeNull();
    expect(own(ucc, 'UCC 2nd Floor Atrium', '2nd')).toBe('Atrium');
    expect(own(weldon, 'Weldon Mezzanine', 'Mezzanine')).toBeNull();
    expect(own(huron, 'Huron Library', 'Main')).toBeNull();
  });

  test('how sure and why, in plain words', () => {
    const row = (e: Partial<Estimate>) => only([view(weldon, {}, e)]).floors[0];
    expect(row({ confidence: 'medium' }).estimate).toBe('Fair estimate');
    expect(row({ why: ['Exam season', '64% of rooms here are booked', 'Usually busy at this hour'] }).why).toBe(
      'Exam season, 64% of rooms here are booked, usually busy at this hour',
    );
    expect(row({ why: [] }).why).toBe('Neither busy nor quiet at this hour');
  });

  test('marks a floor that shares its estimate and reasons with the one above', () => {
    const busy = { why: ['Usually busy at this hour'] };
    const at = (level: number, e: Partial<Estimate>) => view(weldon, { id: `f${level}`, name: `Weldon Stacks ${level}`, floor: `Stacks ${level}`, level }, e);
    const p = only([
      at(5, { ...busy, percent: 90 }),
      at(4, { ...busy, percent: 20, label: 'Tight' }),
      at(3, { ...busy, confidence: 'medium' }),
      at(2, { confidence: 'medium' }),
      at(1, { confidence: 'medium' }),
    ]);
    expect(p.floors.map(f => f.same)).toEqual([false, true, false, false, true]);
  });

  test('a closed floor of an open building gives its reason and no estimate', () => {
    const p = only([
      view(weldon, { id: 'open', floor: '2nd', level: 2 }),
      view(weldon, { id: 'shut', floor: 'Main', level: 1 }, closed(['Closed for repairs'])),
    ]);
    expect(p.floors[1]).toMatchObject({ id: 'shut', percent: null, label: 'Closed', estimate: '', why: 'Closed for repairs' });
  });
});

describe('places kept for some students', () => {
  const lounge = view(ucc, { id: 'lounge', name: 'UCC Law Lounge', kind: 'informal', onlyFor: 'Law students', access: { programs: ['law'] } }, { percent: 95 });
  const atrium = view(ucc, { id: 'atrium', name: 'UCC Atrium', kind: 'informal' }, { percent: 30, label: 'Tight' });
  const law = { programs: new Set(['law' as const]), graduate: false };

  test('are listed with who they are for, without a chance, and do not count', () => {
    const [p] = buildPlaces([lounge, atrium], at, new Map());
    expect(p.best.percent).toBe(30);
    expect(p.onlyFor).toBeUndefined();
    expect(p.floors.find(f => f.id === 'lounge')).toMatchObject({ onlyFor: 'Law students', kept: true, percent: null, estimate: '', why: '' });
  });

  test('come after the rest, whichever floor they are on', () => {
    const upstairs = view(ucc, { id: 'up', name: 'UCC Law Loft', floor: '4th', kind: 'informal', onlyFor: 'Law students', access: { programs: ['law'] } });
    const ids = (who?: typeof law) => buildPlaces([upstairs, lounge, atrium], at, new Map(), who)[0].floors.map(f => f.id);
    expect(ids()).toEqual(['atrium', 'up', 'lounge']);
    expect(ids(law)).toEqual(['up', 'lounge', 'atrium']);
  });

  test('are like any other for those students, still with who they are for', () => {
    const [p] = buildPlaces([lounge, atrium], at, new Map(), law);
    expect(p.best.percent).toBe(95);
    expect(p.floors.find(f => f.id === 'lounge')).toMatchObject({ onlyFor: 'Law students', kept: false, percent: 95 });
  });

  test('rooms that have to be booked say where', () => {
    const [p] = buildPlaces([atrium, view(ucc, { id: 'rooms', kind: 'informal', onlyFor: 'Law students', access: { programs: ['law'] }, bookAt: 'https://x.test/rooms' }, NO_DATA)], at, new Map(), law);
    expect(p.best.percent).toBe(30);
    expect(p.floors.find(f => f.id === 'rooms')).toMatchObject({ bookAt: 'https://x.test/rooms', kept: false, percent: null, estimate: '', why: '' });
    expect(p.floors.map(f => f.id)).toEqual(['atrium', 'rooms']);
  });

  test('a building with nothing else says so instead of a chance', () => {
    const [p] = buildPlaces([lounge], at, new Map());
    expect(p).toMatchObject({ open: true, onlyFor: 'Law students' });
  });
});

describe('study rooms', () => {
  const floor = view(weldon, { id: 'weldon-main', name: 'Weldon Main Floor' });

  test('a building without rooms has none', () => expect(only([floor]).rooms).toBeNull());

  test('free longest first, then free soonest, then booked for good', () => {
    const { rooms, floors } = only(
      [
        floor,
        room(1, 'Weldon Study Room 1', BOOKED),
        room(2, 'Weldon Study Room 2', BOOKED),
        room(3, 'Weldon Study Room 3', FREE),
        room(4, 'Weldon Study Room 4', BOOKED),
        room(5, 'Weldon Study Room 5', FREE),
      ],
      [
        status(1, []),
        status(2, [['2026-12-16T23:30:00.000Z', '2026-12-17T01:00:00.000Z']]),
        status(3, [['2026-12-16T19:00:00.000Z', '2026-12-16T21:30:00.000Z']]),
        status(4, [['2026-12-16T22:30:00.000Z', '2026-12-16T23:00:00.000Z']]),
        status(5, [['2026-12-16T19:00:00.000Z', '2026-12-17T01:00:00.000Z']]),
      ],
    );
    expect(floors).toHaveLength(1);
    expect(rooms).toMatchObject({ count: '2 of 5 free', known: true });
    expect(rooms?.rows[0]).toEqual({ id: 'room-5', name: 'Study Room 5', seats: '6 seats', status: 'Free', hours: 'Until 8 PM', bookUrl: 'https://x.test/5' });
    expect(rooms?.rows.map(r => [r.name, r.status, r.hours])).toEqual([
      ['Study Room 5', 'Free', 'Until 8 PM'],
      ['Study Room 3', 'Free', 'Until 4:30 PM'],
      ['Study Room 4', 'Booked', 'Free at 5:30 PM'],
      ['Study Room 2', 'Booked', 'Free at 6:30 PM'],
      ['Study Room 1', 'Booked', 'Rest of the day'],
    ]);
    // Nothing left to book in the last one.
    expect(rooms?.rows.map(r => r.bookUrl)).toEqual([5, 3, 4, 2, undefined].map(eid => eid && `https://x.test/${eid}`));
  });

  test('says who a room is for when not everyone may book it', () => {
    const family = room(1, 'Weldon Family Room', FREE);
    family.spot.onlyFor = 'people with children';
    const { rooms } = only([floor, family]);
    expect(rooms?.rows[0].onlyFor).toBe('people with children');
    expect(rooms?.count).toBe('1 room'); // not one that anyone may book
  });

  test('without times it still says free or booked', () => {
    const { rooms } = only([floor, room(1, 'Weldon Study Room 1', FREE), room(2, 'Weldon Study Room 2', BOOKED)]);
    expect(rooms?.rows.map(r => [r.status, r.hours])).toEqual([['Free', ''], ['Booked', '']]);
  });

  test('a room whose bookings are not known does not count', () => {
    const { rooms } = only([floor, room(1, 'Weldon Study Room 1', FREE), room(2, 'Weldon Study Room 2', BOOKED), room(3, 'Weldon Study Room 3', NO_DATA)]);
    expect(rooms).toMatchObject({ count: '1 of 2 free', known: true });
  });

  test('no live bookings: the rooms are listed with a plain count', () => {
    const { rooms } = only([floor, room(1, 'Weldon Study Room 1', NO_DATA), room(2, 'Weldon Study Room 2', NO_DATA)]);
    expect(rooms).toMatchObject({ count: '2 rooms', known: false });
    expect(rooms?.rows.map(r => r.name)).toEqual(['Study Room 1', 'Study Room 2']);
  });
});

describe('with the real catalogue', () => {
  const allDay: DayHours = [{ from: '08:00', to: '23:00' }];
  const days = new Map(Array.from({ length: 19 }, (_, i) => [`2026-12-${10 + i}`, allDay] as const));
  const hours: HoursMap = new Map(BUILDINGS.flatMap(b => (b.hours.source === 'libcal' ? [[b.hours.lid, days] as const] : [])));
  const deps: Deps = { fetchGrid: async () => ({ ok: false, reason: 'down' }), fetchHours: async () => hours, now: () => at };

  // Equal chances may be in another order: each page sorts them by the names it shows.
  test.each(['2026-12-16T20:00:00Z', '2026-12-20T20:00:00Z'])("ranks buildings as the phone list does, by the same figures, at %s", async iso => {
    const when = new Date(iso);
    const views = await getSpotsView(when, deps);
    const list = rankPlaces(groupByBuilding(views).values());
    const page = buildPlaces(views, when, new Map());
    // Two that share a building are one on the list, which goes by the better of them.
    const own = (id: string) => page.filter(p => (MAP_ALIASES[p.id] ?? p.id) === id).map(p => p.best.percent ?? -1);
    expect(list.map(s => s.best.percent ?? -1)).toEqual(list.map(s => Math.max(...own(s.buildingId))));

    const alone = new Set(list.map(s => s.buildingId).filter(id => own(id).length === 1));
    expect(page.filter(p => alone.has(p.id)).map(p => p.best.percent)).toEqual(list.filter(s => alone.has(s.buildingId)).map(s => s.best.percent));
    expect(new Set(page.map(p => p.id))).toEqual(new Set(views.map(v => v.building.id)));
  });
});
