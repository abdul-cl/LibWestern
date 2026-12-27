import { describe, expect, it } from 'vitest';
import { floorNow, roomsOn, shortRoomName, takenOn } from '@/lib/floors/now';
import { seatsOn } from '@/lib/floors/plan';
import type { FloorPlan, XY } from '@/lib/floors/types';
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
const room = (eid: number, name: string, over: Partial<Spot> = {}) => view(`room-${eid}`, { name, kind: 'bookable-room', seats: 4, libcal: { lid: 1349, eid }, ...over }, estimate(null));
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

  it('are still there without live times, but nothing is said about them and there is nothing to book', () => {
    for (const live of [null, []]) expect(roomsOn(PLAN, summary, live, at).map(r => [r.eid, r.state, r.bookUrl])).toEqual([[7, 'unknown', undefined], [9, 'unknown', undefined]]);
  });
});

describe('how full a floor is', () => {
  const total = (taken: ReadonlyMap<string, number>) => PLAN.areas.reduce((sum, a) => sum + (taken.get(a.id) ?? 0) * a.pieces.reduce((n, p) => n + p[6], 0), 0) / seatsOn(PLAN);

  it('follows the estimate of the spots on it, whatever a neighbour that shares its place on the map does', () => {
    const own = [view('weldon-main', {}, estimate(50, 0.5)), view('weldon-3', { floor: '3rd' }, estimate(10, 0.98))];
    const taken = takenOn(PLAN, summaryOf(...own), 13);
    expect(total(taken)).toBeCloseTo(0.5, 1);
    const neighbour = { ...view('atrium', {}, estimate(5, 0.99)), building: { id: 'atrium', name: 'Atrium' } };
    const summary = summaryOf(...own);
    expect(takenOn(PLAN, { ...summary, views: [...summary.views, neighbour] }, 13)).toEqual(taken);
  });

  it('is not known while it is closed, so there are no chances either', () => {
    const taken = takenOn(PLAN, summaryOf(view('weldon-main', {}, estimate(null))), 13);
    expect(taken.size).toBe(0);
    expect(floorNow(PLAN, taken, []).chances.size).toBe(0);
  });

  it('gives every part of the floor a chance, better where people settle last', () => {
    const { chances } = floorNow(PLAN, takenOn(PLAN, summaryOf(view('weldon-main', {}, estimate(50, 0.7))), 13), []);
    expect([...chances.keys()]).toEqual(['windows', 'middle']);
    for (const c of chances.values()) {
      expect(c).toBeGreaterThan(0);
      expect(c).toBeLessThan(1);
    }
  });
});
