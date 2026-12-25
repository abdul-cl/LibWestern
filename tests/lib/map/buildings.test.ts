import { describe, expect, test } from 'vitest';
import { floorLevel, groupByBuilding } from '@/lib/map/buildings';
import type { SpotView } from '@/lib/service';
import type { Estimate, Label } from '@/lib/types';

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

  test('library-floor estimate preferred over informal; seats summed', () => {
    const s = groupByBuilding([
      view({ id: 'inf', floor: '2nd', kind: 'informal', percent: 90, seats: 5 }),
      view({ id: 'lib', floor: '2nd', percent: 30, seats: 100 }),
    ]).get('weldon')!;
    expect(s.floors[0].estimate.percent).toBe(30);
    expect(s.floors[0].seats).toBe(105);
    expect(s.floors[0].spotIds).toEqual(['inf', 'lib']);
  });

  test('without a library-floor view the highest percent wins (null lowest)', () => {
    const s = groupByBuilding([
      view({ id: 'n', floor: '2nd', kind: 'informal', percent: null }),
      view({ id: 'p', floor: '2nd', kind: 'informal', percent: 20 }),
    ]).get('weldon')!;
    expect(s.floors[0].estimate.percent).toBe(20);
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

  test('single floor is not multiFloor', () => {
    const s = groupByBuilding([view({ id: 'a', floor: '2nd' }), view({ id: 'b', floor: '2nd', kind: 'informal' })]).get('weldon')!;
    expect(s.multiFloor).toBe(false);
    expect(s.floors).toHaveLength(1);
  });

  test('rooms-only building: no floors, best from first view', () => {
    const s = groupByBuilding([
      view({ id: 'r1', b: 'sei', bName: 'SEI', floor: '1', kind: 'bookable-room', percent: 55 }),
      view({ id: 'r2', b: 'sei', bName: 'SEI', floor: '1', kind: 'bookable-room', percent: 10 }),
    ]).get('sei')!;
    expect(s.floors).toEqual([]);
    expect(s.multiFloor).toBe(false);
    expect(s.best.percent).toBe(55);
  });

  test('ivey views merge into the business summary (name from business view)', () => {
    const m = groupByBuilding([
      view({ id: 'iv', b: 'ivey', bName: 'Ivey', floor: '2nd' }),
      view({ id: 'bz', b: 'business', bName: 'Business', floor: 'Ground' }),
    ]);
    expect(m.has('ivey')).toBe(false);
    const s = m.get('business')!;
    expect(s.buildingId).toBe('business');
    expect(s.name).toBe('Business');
    expect(s.views.map(v => v.spot.id).sort()).toEqual(['bz', 'iv']);
    expect(s.floors.map(f => f.spotIds)).toEqual([['bz']]);
  });

  test('alias-only building takes the first view name', () => {
    const s = groupByBuilding([view({ id: 'iv', b: 'ivey', bName: 'Ivey', floor: '2nd' })]).get('business')!;
    expect(s.name).toBe('Ivey');
  });

  test('aliased spots join views but never floors', () => {
    const s = groupByBuilding([
      view({ id: 'business-main', b: 'business', bName: 'Business', floor: 'Main', level: 1, seats: 100 }),
      view({ id: 'ivey-atrium', b: 'ivey', bName: 'Ivey', floor: 'Main', level: 1, kind: 'informal', seats: 20 }),
    ]).get('business')!;
    expect(s.floors).toHaveLength(1);
    expect(s.floors[0].spotIds).toEqual(['business-main']);
    expect(s.floors[0].seats).toBe(100);
    expect(s.views.map(v => v.spot.id)).toContain('ivey-atrium');
  });
});
