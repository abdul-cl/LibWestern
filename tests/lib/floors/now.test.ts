import { describe, expect, it } from 'vitest';
import { closedOn, floorNow, limitsOn, roomsOn, shortRoomName, takenOn } from '@/lib/floors/now';
import { areaSeats } from '@/lib/floors/plan';
import type { FloorPlan, PlanArea, XY } from '@/lib/floors/types';
import type { RoomStatus } from '@/lib/libcal/grid';
import { groupByBuilding } from '@/lib/map/buildings';
import type { SpotView } from '@/lib/service';
import type { Estimate, Spot } from '@/lib/types';

const at = new Date('2027-01-20T18:10:00Z'); // 1:10 PM in Toronto
const box = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

const estimate = (percent: number | null, taken?: number): Estimate => ({
  status: percent === null ? 'closed' : 'open', percent, label: percent === null ? 'Closed' : 'Filling up', confidence: 'low', why: [], ...(taken === undefined ? {} : { taken }),
});
const weldon = { id: 'weldon', name: 'D.B. Weldon Library', shortName: 'Weldon' };
const view = (id: string, spot: Partial<Spot>, e: Estimate, building: SpotView['building'] = weldon): SpotView => ({
  spot: { id, name: id, buildingId: building.id, floor: 'Main', kind: 'library-floor', seats: 40, seatsSource: 'estimated', noise: 'quiet', amenities: [], profile: 'big-library', confidence: 'low', coords: { lat: 43, lng: -81 }, ...spot },
  building,
  estimate: e,
  hoursConfidence: 'high',
});
const room = (eid: number, name: string, over: Partial<Spot> = {}) => view(`room-${eid}`, { name, kind: 'bookable-room', seats: 4, libcal: { lid: 1349, eid }, ...over }, estimate(100));
const summaryOf = (...views: SpotView[]) => groupByBuilding(views).get('weldon')!;

const PLAN: FloorPlan = {
  floor: 'Main', basis: 'plan', outline: box(0, 0, 40, 30), walls: [], blocks: [], sources: [],
  areas: [
    { id: 'windows', name: 'Windows', seating: 'carrels', window: true, pieces: Array.from({ length: 20 }, (_, i) => ['desk', 1 + (i % 10) * 1.2, 2 + Math.floor(i / 10) * 2, 0, 1, 0.6, 1]) },
    { id: 'middle', name: 'Middle', seating: 'tables', pieces: Array.from({ length: 5 }, (_, i) => ['table', 20, 4 + i * 4, 0, 1.8, 1, 4]) },
  ],
  rooms: [{ eid: 7, ring: box(30, 20, 36, 26) }, { eid: 9, ring: box(30, 0, 36, 6) }, { eid: 99, ring: box(0, 20, 6, 26) }],
};
const status = (eid: number, start: string, end: string): RoomStatus =>
  ({ eid, name: `${eid}`, capacity: 4, bookUrl: `https://western.libcal.com/space/${eid}`, freeBlocks: [{ start: `2027-01-20T${start}:00Z`, end: `2027-01-20T${end}:00Z` }] }) as unknown as RoomStatus;

describe('what a room is called on the plan', () => {
  it('is its number, or what tells it from its neighbours', () => {
    expect(shortRoomName('Study Room 240')).toBe('240');
    expect(shortRoomName('Study Room 245A')).toBe('245A');
    expect(shortRoomName('Collaborative Table A')).toBe('Table A');
    expect(shortRoomName('Media Room')).toBe('Media Room');
  });
});

describe('the rooms on a floor', () => {
  const summary = summaryOf(view('weldon-main', {}, estimate(50)), room(7, 'Weldon Study Room 240'), room(9, 'Weldon Study Room 241', { onlyFor: 'graduate students' }));

  it('are those on its plan, as they stand at that time', () => {
    const rooms = roomsOn(PLAN, summary, [status(7, '18:00', '20:30'), status(9, '18:30', '20:00')], at);
    expect(rooms).toEqual([
      { eid: 7, name: 'Study Room 240', short: '240', seats: 4, bookUrl: 'https://western.libcal.com/space/7', onlyFor: undefined, state: 'free', time: '2027-01-20T20:30:00Z' },
      { eid: 9, name: 'Study Room 241', short: '241', seats: 4, bookUrl: 'https://western.libcal.com/space/9', onlyFor: 'graduate students', state: 'soon', time: '2027-01-20T18:30:00Z' },
    ]);
  });

  it('are closed when their library is, not booked', () => {
    const closed = summaryOf(view('weldon-main', {}, estimate(null)), { ...room(7, 'Weldon Study Room 240'), estimate: estimate(null) });
    expect(roomsOn(PLAN, closed, [{ ...status(7, '18:00', '20:30'), freeBlocks: [] }], at).map(r => [r.state, r.time])).toEqual([['closed', null]]);
  });

  it('have nothing to book on a day that is not open for booking yet', () => {
    const [first] = roomsOn(PLAN, summary, [{ ...status(7, '18:00', '20:30'), freeBlocks: [], unlisted: true }], at);
    expect([first.state, first.bookUrl]).toEqual(['unknown', undefined]);
  });

  it('are still there without live times, but nothing is said about them and there is nothing to book', () => {
    for (const live of [null, []]) expect(roomsOn(PLAN, summary, live, at).map(r => [r.eid, r.state, r.bookUrl])).toEqual([[7, 'unknown', undefined], [9, 'unknown', undefined]]);
  });
});

const club: PlanArea = { id: 'club', name: 'Club room', seating: 'tables', spot: 'weldon-club', room: box(30, 8, 38, 16), pieces: [['table', 34, 12, 0, 1.8, 1, 4]] };
const hall: PlanArea = { id: 'hall', name: 'Hall', seating: 'lecture', room: box(10, 22, 28, 29), pieces: [['bar', 19, 25, 0, 10, 0.5, 20]] };
const FULL: FloorPlan = { ...PLAN, areas: [...PLAN.areas, club, hall] };
const forClub = { onlyFor: 'law students', access: { programs: ['law' as const] } };

describe('how full a floor is', () => {
  const total = (taken: ReadonlyMap<string, number>) => {
    const seats = (areas: PlanArea[]) => areas.reduce((sum, a) => sum + areaSeats(a), 0);
    return PLAN.areas.reduce((sum, a) => sum + (taken.get(a.id) ?? 0) * areaSeats(a), 0) / seats(PLAN.areas);
  };

  it('follows the estimate of the spot whose seats they are', () => {
    const taken = takenOn(PLAN, summaryOf(view('weldon-main', {}, estimate(50, 0.5)), view('weldon-3', { floor: '3rd' }, estimate(10, 0.98))), 13);
    expect(total(taken)).toBeCloseTo(0.5, 1);
  });

  it('goes by each spot of its own where there are several, and a lecture hall is all taken or all free', () => {
    const main = view('weldon-main', {}, estimate(50, 0.5));
    const taken = takenOn(FULL, summaryOf(main, view('weldon-club', {}, estimate(90, 0.1)), view('weldon-hall', { profile: 'lecture-hall' }, estimate(20, 0.8))), 13);
    expect(taken.get('club')).toBeCloseTo(0.1, 5);
    expect(taken.get('hall')).toBe(0.8);
    expect(total(taken)).toBeCloseTo(0.5, 1);
    expect([...taken].filter(([id]) => id !== 'club' && id !== 'hall')).toEqual([...takenOn(PLAN, summaryOf(main), 13)]);
  });

  it('says nothing of seats that are not for the person looking, and as much of them as of any for someone they are for', () => {
    const summary = summaryOf(view('weldon-main', {}, estimate(50, 0.5)), view('weldon-club', forClub, estimate(90, 0.1)));
    const law = { programs: new Set(['law' as const]), graduate: false };
    expect([...takenOn(FULL, summary, 13).keys()]).toEqual(['windows', 'middle']);
    expect([...takenOn(FULL, summary, 13, law).keys()]).toEqual(['windows', 'middle', 'club']);
    expect(limitsOn(FULL, summary)).toEqual(new Map([['club', { who: 'law students', access: { programs: ['law'] }, mine: false }]]));
    expect(limitsOn(FULL, summary, law).get('club')?.mine).toBe(true);
  });

  it('has no chance to give for rooms that have to be booked, but says where', () => {
    const summary = summaryOf(view('weldon-club', { ...forClub, bookAt: 'https://x.test/club' }, { ...estimate(null), status: 'open', label: 'Unknown' }));
    const law = { programs: new Set(['law' as const]), graduate: false };
    expect(takenOn(FULL, summary, 13, law).has('club')).toBe(false);
    expect(limitsOn(FULL, summary, law).get('club')).toMatchObject({ mine: true, bookAt: 'https://x.test/club' });
  });

  it('is not known while it is closed, so there are no chances either', () => {
    const taken = takenOn(PLAN, summaryOf(view('weldon-main', {}, estimate(null))), 13);
    expect(taken.size).toBe(0);
    expect(floorNow(PLAN, taken, new Map(), []).chances.size).toBe(0);
  });

  it('says which parts are closed while others are open, as far as they are for the person looking', () => {
    const open = view('weldon-main', {}, estimate(50, 0.5));
    const shut = view('weldon-club', forClub, estimate(null));
    const law = { programs: new Set(['law' as const]), graduate: false };
    expect([...closedOn(FULL, summaryOf(open, { ...shut, spot: { ...shut.spot, onlyFor: undefined } })).keys()]).toEqual(['club']);
    expect(closedOn(FULL, summaryOf(open, shut)).size).toBe(0);
    expect(closedOn(FULL, summaryOf(open, shut), law).get('club')).toBe(shut.estimate);
    // Of a floor that is all closed, that is said once, of the floor.
    expect(closedOn(FULL, summaryOf({ ...open, estimate: estimate(null) }, shut), law).size).toBe(0);
  });

  it('gives every part of the floor a chance, better where people settle last', () => {
    const { chances } = floorNow(PLAN, takenOn(PLAN, summaryOf(view('weldon-main', {}, estimate(50, 0.7))), 13), new Map(), []);
    expect([...chances.keys()]).toEqual(['windows', 'middle']);
    for (const c of chances.values()) {
      expect(c).toBeGreaterThan(0);
      expect(c).toBeLessThan(1);
    }
  });
});
