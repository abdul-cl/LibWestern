import { describe, expect, test } from 'vitest';
import type { Me } from '@/lib/access';
import { allClosed, floorLabel, floorLevel, groupByBuilding, placeLabel } from '@/lib/map/buildings';
import type { SpotView } from '@/lib/service';
import type { Access, Estimate, Label } from '@/lib/types';

function est(percent: number | null, over: Partial<Estimate> = {}): Estimate {
  const label: Label = percent === null ? 'Closed' : percent >= 60 ? 'Lots of space' : 'Tight';
  return { status: percent === null ? 'closed' : 'open', percent, label, confidence: 'medium', why: [], ...over } as Estimate;
}

interface V {
  id: string;
  b?: string;
  bName?: string;
  floor: string;
  kind?: 'library-floor' | 'bookable-room' | 'informal';
  level?: number;
  percent?: number | null;
  seats?: number;
  rooms?: SpotView['rooms'];
}

function view(v: V): SpotView {
  const b = v.b ?? 'weldon';
  return {
    spot: {
      id: v.id,
      name: v.id,
      buildingId: b,
      floor: v.floor,
      level: v.level,
      kind: v.kind ?? 'library-floor',
      seats: v.seats ?? 10,
      coords: { lat: 0, lng: 0 },
    },
    building: { id: b, name: v.bName ?? 'Weldon' },
    estimate: est(v.percent === undefined ? 50 : v.percent),
    hoursConfidence: 'high',
    ...(v.rooms ? { rooms: v.rooms } : {}),
  } as unknown as SpotView;
}

describe('floorLevel', () => {
  test.each([
    ['Basement', 0, -1],
    ['Lower Level', 0, -1],
    ['Ground', 0, 0],
    ['Main Floor', 0, 0],
    ['1st', 0, 0],
    ['1', 0, 0],
    ['Mezzanine', 0, 0.5],
    ['2nd', 0, 1],
    ['2', 0, 1],
    ['3rd', 0, 2],
    ['4th Floor', 0, 3],
    ['Atrium', 0, 0],
  ])('%s', (name, _x, expected) => {
    expect(floorLevel(name)).toBe(expected);
  });

  test('explicit level wins', () => {
    expect(floorLevel('Whatever', 4)).toBe(4);
  });
});

describe('groupByBuilding', () => {
  test('carries the short name people use', () => {
    const v = view({ id: 'a', floor: 'Main Floor' });
    v.building.shortName = 'Weldon';
    expect([...groupByBuilding([v]).values()][0].shortName).toBe('Weldon');
    expect([...groupByBuilding([view({ id: 'b', floor: 'Main Floor' })]).values()][0].shortName).toBeUndefined();
  });
  test('floors sorted by level; rooms excluded from floors', () => {
    const m = groupByBuilding([
      view({ id: 'a3', floor: '3rd' }),
      view({ id: 'a1', floor: 'Ground' }),
      view({ id: 'r', floor: '2nd', kind: 'bookable-room', rooms: { free: 2, total: 5, liveAvailable: true } }),
      view({ id: 'a2', floor: '2nd' }),
    ]);
    const s = m.get('weldon')!;
    expect(s.floors.map(f => f.floor)).toEqual(['Ground', '2nd', '3rd']);
    expect(s.floors.map(f => f.level)).toEqual([0, 1, 2]);
    expect(s.floors[1].spotIds).toEqual(['a2']);
    expect(s.multiFloor).toBe(true);
    expect(s.rooms).toEqual({ free: 2, total: 5, liveAvailable: true });
    expect(s.views).toHaveLength(4);
  });

  test('uses spot.level when present', () => {
    const s = groupByBuilding([view({ id: 'x', floor: 'Odd', level: 7 })]).get('weldon')!;
    expect(s.floors[0].level).toBe(7);
  });

  test('a floor goes by the best there is on it; seats summed', () => {
    const s = groupByBuilding([
      view({ id: 'inf', floor: '2nd', kind: 'informal', percent: 90, seats: 5 }),
      view({ id: 'lib', floor: '2nd', percent: 30, seats: 100 }),
    ]).get('weldon')!;
    expect(s.floors[0].estimate.percent).toBe(90);
    expect(s.floors[0].seats).toBe(105);
    expect(s.floors[0].spotIds).toEqual(['inf', 'lib']);
  });

  test('a chance goes before no estimate, and no estimate before closed', () => {
    const s = groupByBuilding([
      view({ id: 'n', floor: '2nd', kind: 'informal', percent: null }),
      view({ id: 'p', floor: '2nd', kind: 'informal', percent: 20 }),
    ]).get('weldon')!;
    expect(s.floors[0].estimate.percent).toBe(20);
  });

  test('of floors with the same chance, the emptier one is best', () => {
    const at = (id: string, floor: string, taken: number) => ({ ...view({ id, floor }), estimate: est(90, { taken }) });
    expect(groupByBuilding([at('a', '1st', 0.57), at('b', '2nd', 0.52), at('c', '3rd', 0.55)]).get('weldon')!.best.taken).toBe(0.52);
  });

  test('best skips closed floors', () => {
    const s = groupByBuilding([
      view({ id: 'g', floor: 'Ground', percent: null }),
      view({ id: 'f2', floor: '2nd', percent: 40 }),
      view({ id: 'f3', floor: '3rd', percent: 70 }),
    ]).get('weldon')!;
    expect(s.best.percent).toBe(70);
  });

  test('all closed: best is the first floor', () => {
    const s = groupByBuilding([
      view({ id: 'f2', floor: '2nd', percent: null }),
      view({ id: 'g', floor: 'Ground', percent: null }),
    ]).get('weldon')!;
    expect(s.best).toBe(s.floors[0].estimate);
  });

  /** One that is open until `closesAt`, or closed and opens then. */
  const until = (id: string, floor: string, percent: number, closesAt?: string) => ({ ...view({ id, floor }), estimate: est(percent, { closesAt }) });
  const opens = (id: string, floor: string, opensAt?: string) => ({ ...view({ id, floor }), estimate: est(null, { opensAt }) });

  test('is open until the last of it closes, wherever the best chance is', () => {
    const views = [until('hall', 'Main', 40, '2027-01-20T03:30:00Z'), until('reading-room', 'Main', 97, '2027-01-20T00:00:00Z'), until('upstairs', '2nd', 60, '2027-01-20T02:00:00Z')];
    const s = groupByBuilding(views).get('weldon')!;
    expect(s.best.percent).toBe(97);
    expect(s.hours.closesAt).toBe('2027-01-20T03:30:00Z');
    expect(s.floors.map(f => f.hours.closesAt)).toEqual(['2027-01-20T03:30:00Z', '2027-01-20T02:00:00Z']);
    expect(groupByBuilding([...views, until('any-hour', '2nd', 10)]).get('weldon')!.hours.closesAt).toBeUndefined();
  });

  test('all closed: it opens when the first of it does', () => {
    const s = groupByBuilding([opens('library', 'Main', '2027-01-25T13:00:00Z'), opens('nobody-knows', 'Main'), opens('hall', 'Main', '2027-01-23T16:00:00Z'), opens('upstairs', '2nd', '2027-01-24T13:00:00Z')]).get('weldon')!;
    expect(s.best.opensAt).toBe('2027-01-23T16:00:00Z');
    expect(s.hours).toBe(s.best);
    expect(s.floors[0].estimate.opensAt).toBe('2027-01-23T16:00:00Z');
  });

  test('single floor is not multiFloor', () => {
    const s = groupByBuilding([view({ id: 'a', floor: '2nd' }), view({ id: 'b', floor: '2nd', kind: 'informal' })]).get('weldon')!;
    expect(s.multiFloor).toBe(false);
    expect(s.floors).toHaveLength(1);
  });

  test('rooms-only building: no floors, best from its rooms', () => {
    const s = groupByBuilding([
      view({ id: 'r1', b: 'sei', bName: 'SEI', floor: '1', kind: 'bookable-room', percent: 55 }),
      view({ id: 'r2', b: 'sei', bName: 'SEI', floor: '1', kind: 'bookable-room', percent: 10 }),
    ]).get('sei')!;
    expect(s.floors).toEqual([]);
    expect(s.multiFloor).toBe(false);
    expect(s.best.percent).toBe(55);
  });

  test('the business library merges into the Ivey summary, which keeps its own name', () => {
    const m = groupByBuilding([
      view({ id: 'bz', b: 'business', bName: 'Business', floor: '2nd' }),
      view({ id: 'iv', b: 'ivey', bName: 'Ivey', floor: 'Ground' }),
    ]);
    expect(m.has('business')).toBe(false);
    const s = m.get('ivey')!;
    expect(s.buildingId).toBe('ivey');
    expect(s.name).toBe('Ivey');
    expect(s.views.map(v => v.spot.id).sort()).toEqual(['bz', 'iv']);
    expect(s.floors.map(f => f.spotIds)).toEqual([['iv'], ['bz']]);
  });

  test('alias-only building takes the first view name', () => {
    const s = groupByBuilding([view({ id: 'bz', b: 'business', bName: 'Business', floor: '2nd' })]).get('ivey')!;
    expect(s.name).toBe('Business');
  });

  test('spots of both on one floor are one floor', () => {
    const s = groupByBuilding([
      view({ id: 'business-main', b: 'business', bName: 'Business', floor: 'Main', level: 1, seats: 100 }),
      view({ id: 'ivey-hall', b: 'ivey', bName: 'Ivey', floor: 'Main', level: 1, kind: 'informal', seats: 20 }),
    ]).get('ivey')!;
    expect(s.floors).toHaveLength(1);
    expect(s.floors[0].spotIds).toEqual(['business-main', 'ivey-hall']);
    expect(s.floors[0].seats).toBe(120);
  });

  describe('places kept for some students', () => {
    const only = (v: SpotView, onlyFor: string, access?: Access): SpotView => ({ ...v, spot: { ...v.spot, onlyFor, access } });
    const law: Access = { programs: ['law'] };
    const main = view({ id: 'main', floor: 'Main', percent: 30 });
    const lounge = only(view({ id: 'lounge', floor: 'Main', percent: 90 }), 'Law students', law);
    const upstairs = only(view({ id: 'up', floor: '2nd', percent: 95 }), 'Law students', law);
    const lawyer: Me = { programs: new Set(['law']), graduate: false };
    const of = (views: SpotView[], me?: Me) => groupByBuilding(views, me).get('weldon')!;

    test('count for nobody else', () => {
      const s = of([main, lounge, upstairs]);
      expect(s.best.percent).toBe(30);
      expect(s.keptFor).toBeUndefined();
      expect(s.floors.map(f => [f.floor, f.estimate.percent, f.keptFor?.who])).toEqual([['Main', 30, undefined], ['2nd', 95, 'Law students']]);
      expect(floorLabel(s.floors[1])).toBe('Unknown');
    });

    test('count like any other for those students', () => {
      const s = of([main, lounge, upstairs], lawyer);
      expect(s.best.percent).toBe(95);
      expect(s.floors.map(f => [f.estimate.percent, f.keptFor])).toEqual([[90, undefined], [95, undefined]]);
    });

    test("one for only some of them doesn't speak for the building, or for its floor, unless there is nothing else", () => {
      const upper = only(view({ id: 'upper', floor: '2nd', percent: 95 }), 'upper-year Law students', { ...law, some: true });
      const s = of([main, upper], lawyer);
      expect(s.best.percent).toBe(30);
      expect(s.floors.map(f => [f.estimate.percent, f.keptFor])).toEqual([[30, undefined], [95, undefined]]);
      const beside = { ...upper, spot: { ...upper.spot, floor: 'Main' } };
      expect(of([main, beside], lawyer).floors[0].estimate.percent).toBe(30);
      expect(of([upper], lawyer).best.percent).toBe(95);
    });

    test('a floor of nothing but rooms they have to book says where', () => {
      const rooms = { ...upstairs, spot: { ...upstairs.spot, bookAt: 'https://x.test/rooms' } };
      expect(of([main, rooms], lawyer).floors.map(f => f.bookAt)).toEqual([undefined, 'https://x.test/rooms']);
      expect(of([main, rooms]).floors.map(f => f.bookAt)).toEqual([undefined, undefined]);
      expect(of([main, view({ id: 'two', floor: '2nd' }), rooms], lawyer).floors[1].bookAt).toBeUndefined();
    });

    test('make the whole building one for them when there is nothing else in it', () => {
      const s = of([lounge, upstairs]);
      expect(s.keptFor).toEqual({ who: 'Law students', access: law });
      expect(placeLabel(s)).toBe('Unknown');
      expect(allClosed(new Map([['weldon', s]]))).toBe(true);
      expect(of([lounge, upstairs], lawyer).keptFor).toBeUndefined();
    });
  });
});
