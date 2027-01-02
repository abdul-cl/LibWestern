import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import FloorBody from '@/components/floor/FloorBody';
import FloorHead from '@/components/floor/FloorHead';
import { createFloorFocus } from '@/components/floor/focus';
import type { FloorView } from '@/components/floor/useFloor';
import PlanLink from '@/components/panel/PlanLink';
import { type FloorNow, floorNow, type FloorRoom } from '@/lib/floors/now';
import type { FloorPlan, PlanArea, XY } from '@/lib/floors/types';
import { groupByBuilding } from '@/lib/map/buildings';
import type { SpotView } from '@/lib/service';
import type { Estimate } from '@/lib/types';

// What the panel beside an open floor says. That it opens, closes and picks is tested in floorFlow.

beforeEach(() => void vi.useFakeTimers({ now: new Date('2027-01-20T18:10:00Z') })); // Wed 1:10 PM in Toronto
afterEach(() => void vi.useRealTimers());

const read = (el: ReactElement) => renderToStaticMarkup(el).replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ').trim();
const estimate = (percent: number | null, over: Partial<Estimate> = {}): Estimate => ({ status: percent === null ? 'closed' : 'open', percent, label: percent === null ? 'Closed' : 'Some space', confidence: 'low', why: [], ...over });
const box = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const area = (id: string, over: Partial<PlanArea> = {}): PlanArea => ({ id, name: `${id} tables`, seating: 'tables', pieces: [['table', 5, 5, 0, 1.8, 1, 4], ['table', 5, 9, 0, 1.8, 1, 4]], ...over });
const PLAN: FloorPlan = {
  floor: 'Main', basis: 'plan', outline: box(0, 0, 40, 30), walls: [], blocks: [], sources: [{ name: 'The space plan', url: 'https://x.test/plan.pdf' }, { name: 'A visit' }],
  areas: [area('Front'), area('Back', { note: 'Locked in the evening' })],
  rooms: [],
};
const free = (eid: number, short: string, over: Partial<FloorRoom> = {}): FloorRoom => ({ eid, name: `Study Room ${short}`, short, seats: 4, state: 'free', time: '2027-01-20T20:30:00Z', bookUrl: `https://x.test/${eid}`, ...over });

const building = { id: 'weldon', name: 'D.B. Weldon Library', shortName: 'Weldon' };
const spot = (floor: string, level: number, e: Estimate): SpotView => ({
  spot: { id: floor, name: floor, buildingId: 'weldon', floor, level, kind: 'library-floor', seats: 110, seatsSource: 'estimated', noise: 'quiet', amenities: [], profile: 'big-library', confidence: 'low', coords: { lat: 43, lng: -81 } },
  building, estimate: e, hoursConfidence: 'high',
});
const view = (over: Partial<FloorView> = {}, e = estimate(62), now: Partial<FloorNow> = {}): FloorView => {
  const summary = groupByBuilding([spot('Main', 1, e), spot('2nd', 2, estimate(30))]).get('weldon')!;
  return {
    building: summary,
    floor: summary.floors[0],
    plans: { status: 'loading' },
    now: { ...floorNow(PLAN, new Map([['Front', 0.5], ['Back', 0.9]]), new Map(), []), ...now },
    rooms: { any: false, when: new Date(), times: 'known', res: { status: 'idle' } },
    ...over,
  };
};
const body = (v: FloorView) => read(createElement(FloorBody, { view: v, focus: createFloorFocus(), onAt: () => {} }));

describe('beside an open floor', () => {
  test('where to look comes with its chance and what is there', () => {
    const text = body(view());
    expect(text).toMatch(/Where to look Front tables \d+% About 8 seats at tables Back tables \d+% About 8 seats at tables\. Locked in the evening/);
    expect(text).not.toContain('Study rooms');
    expect(text).not.toContain('Free to book');
  });

  test('a part that is closed while the rest is open says so, and when it opens', () => {
    const closed = new Map([['Back', estimate(null, { opensAt: '2027-01-21T12:00:00Z' })]]);
    const text = body(view({}, estimate(62), { chances: new Map([['Front', 0.5]]), closed }));
    expect(text).toContain('Back tables Closed Opens tomorrow 7 AM. About 8 seats at tables');
    expect(text.match(/Closed/g)).toHaveLength(1);
  });

  test('seats kept for others say for whom, with a way to say you are one of them; for someone who is, their chance', () => {
    const limit = { who: 'Law students', access: { programs: ['law' as const] } };
    const locked = { chances: new Map([['Front', 0.5]]), limits: new Map([['Back', { ...limit, mine: false }]]) };
    expect(body(view({}, estimate(62), locked))).toMatch(/Back tables Only for Law students\. About 8 seats at tables\. Locked in the evening That's me/);
    const mine = { chances: new Map([['Front', 0.5], ['Back', 0.4]]), limits: new Map([['Back', { ...limit, mine: true }]]) };
    const text = body(view({}, estimate(62), mine));
    expect(text).toContain('Back tables 40% Only for Law students. About 8 seats at tables');
    expect(text).not.toContain("That's me");
  });

  test('two groups of seats for the same people ask once, and rooms that have to be booked have a link once they are yours', () => {
    const limit = { who: 'Law students', access: { programs: ['law' as const] }, bookAt: 'https://x.test/law' };
    const both = (mine: boolean) => new Map(['Front', 'Back'].map(id => [id, { ...limit, mine }]));
    const locked = body(view({}, estimate(62), { chances: new Map(), limits: both(false) }));
    expect(locked.match(/That's me/g)).toHaveLength(1);
    expect(locked.match(/Only for Law students/g)).toHaveLength(1);
    expect(locked).not.toContain('Book now');
    const mine = body(view({}, estimate(62), { chances: new Map(), limits: both(true) }));
    expect(mine.match(/Book now/g)).toHaveLength(2);
    expect(mine.match(/Only for Law students/g)).toHaveLength(1);
    expect(mine).not.toContain("That's me");
  });

  test('a floor that is all kept for others has no key to colours it does not show', () => {
    const kept = view({}, estimate(62), { chances: new Map(), limits: new Map(['Front', 'Back'].map(id => [id, { who: 'Law students', access: { programs: ['law' as const] }, mine: false }])) });
    const text = body({ ...kept, floor: { ...kept.floor, keptFor: { who: 'Law students', access: { programs: ['law'] } } } });
    expect(text).toContain("These seats aren't for everyone, so the plan shows where they are, but no colours. Seats on this floor");
    expect(text).not.toMatch(/The chance of a free seat|%|That's me/);
  });

  test("the floor's own number is explained, since it is none of the plan's colours", () => {
    expect(body(view())).toContain('The chance of a free seat within a few steps 0% 50% 100% The 62% above is for the floor as a whole.');
    expect(body(view({}, { ...estimate(null), status: 'open', label: 'Unknown' }))).not.toContain('above is for');
  });

  test('where a floor has several places, its number is that of the best, by name if it has one', () => {
    const says = (name: string) => {
      const best = spot('Main', 1, estimate(62));
      const other = spot('Main', 1, estimate(20));
      const summary = groupByBuilding([{ ...best, spot: { ...best.spot, id: 'best', name } }, { ...other, spot: { ...other.spot, id: 'other', name: 'Weldon Great Hall' } }]).get('weldon')!;
      return body(view({ building: summary, floor: summary.floors[0] }));
    };
    expect(says('Weldon Reading Room')).toContain('The 62% above is for Reading Room, the best place on this floor.');
    expect(says('Weldon Main Floor')).toContain('The 62% above is for the best place on this floor.');
  });

  test('a floor that is one lecture hall has one number: whether a class is on', () => {
    const text = body(view({}, estimate(11), { plan: { ...PLAN, areas: [area('Hall', { seating: 'lecture' })] }, chances: new Map([['Hall', 0.11]]) }));
    expect(text).toContain('The chance that no class is on');
    expect(text).not.toMatch(/within a few steps|above is for/);
  });

  test('a sketch is called one right away, open or closed; a floor with a plan is not', () => {
    const sketch = { ...PLAN, basis: 'sketch' as const };
    expect(body(view())).not.toContain('A sketch');
    expect(body(view({}, estimate(62), { plan: sketch }))).toContain('A sketch: there is no full public plan of this floor');
    expect(body(view({}, estimate(null), { plan: sketch }))).toContain('A sketch: there is no full public plan of this floor');
  });

  test('study rooms: the free ones first, longest free at the top, then those free soonest; each with what its colour means', () => {
    const rooms = [
      free(1, '240', { state: 'busy', time: null }), free(2, '241', { time: '2027-01-20T19:00:00Z' }), free(3, '242', { state: 'soon', time: '2027-01-20T18:30:00Z' }), free(4, '243'),
      free(5, '244', { state: 'busy', time: '2027-01-20T21:00:00Z', onlyFor: 'law students' }),
    ];
    const text = body(view({}, estimate(62), { rooms, plan: { ...PLAN, rooms: rooms.map(r => ({ eid: r.eid, ring: box(0, 0, 1, 1), ...(r.eid < 3 ? { approx: true as const } : {}) })) } }));
    expect(text).toContain('Free to book Free within the hour Booked');
    expect(text).toContain(
      'Study rooms 5 on this floor Study Room 243 Free until 3:30 PM, 4 seats Book now Study Room 241 Free until 2 PM, 4 seats Book now Study Room 242 Free from 1:30 PM, 4 seats Book now ' +
        'Study Room 244 Booked until 4 PM, 4 seats, only for law students Book now Study Room 240 Booked for the rest of the day, 4 seats Book now',
    );
    expect(text).toContain("Where exactly on this floor 240 and 241 are isn't published.");
  });

  test('study rooms without times have no colours, and the key says why instead of naming them', () => {
    const rooms = [free(1, '240', { state: 'unknown', time: null, bookUrl: undefined })];
    const live = { any: true, when: new Date(), times: 'far' as const, res: { status: 'idle' as const } };
    const text = body(view({ rooms: live }, estimate(62), { rooms, plan: { ...PLAN, rooms: [{ eid: 1, ring: box(0, 0, 1, 1) }] } }));
    expect(text).toContain("The study rooms have no colours. Western hasn't opened room bookings for this day yet. It does that about two weeks ahead.");
    expect(text).not.toContain('Free to book');
    expect(text.match(/hasn't opened/g)).toHaveLength(1);
    expect(text).toContain('Study Room 240 4 seats');
  });

  test('closed: where the seats are, and no figures', () => {
    const text = body(view({}, estimate(null, { opensAt: '2027-01-21T13:00:00Z' }), { chances: new Map() }));
    expect(text).toContain('It is closed at this time, so the plan shows where the seats are, but no colours. See Thursday at 11 AM');
    expect(text).toContain('Seats on this floor Front tables About 8 seats at tables');
    expect(text).not.toContain('%');
  });

  test('a time too far ahead to look at is not offered', () => {
    expect(body(view({}, estimate(null, { opensAt: '2027-09-01T13:00:00Z' })))).not.toContain('See ');
    expect(body(view({}, estimate(null)))).not.toContain('See ');
  });

  test('while its plan loads it says so, and when that fails, how to go on', () => {
    expect(body(view({ now: null }))).toBe('Loading the floor plan');
    expect(body(view({ now: null, plans: { status: 'error', retry: () => {} } }))).toBe("Couldn't load the floor plan. Check your connection. Try again");
  });
});

describe('the top of an open floor', () => {
  const head = (v: FloorView) => read(createElement(FloorHead, { view: v, viewsAt: null, onFloor: () => {}, onBack: () => {} }));

  test('says where it is, its hours, its own chance, and the floors beside it', () => {
    expect(head(view({}, estimate(62, { closesAt: '2027-01-21T04:00:00Z' })))).toBe('Weldon Main floor Open until 11 PM 62% Some space Rough estimate Main 2nd');
  });

  test('closed there is no chance to give, and without an estimate it says so', () => {
    expect(head(view({}, estimate(null)))).not.toContain('%');
    expect(head(view({}, { ...estimate(null), status: 'open', label: 'Unknown' }))).toContain('No seat estimate');
  });

  test('a place that is all on one floor says which one that is', () => {
    const summary = groupByBuilding([spot('Main', 1, estimate(62))]).get('weldon')!;
    expect(head(view({ building: summary, floor: summary.floors[0] }))).toMatch(/^Weldon Main floor Open/);
  });
});

test('a place that is all on one floor has a single line that opens its plan', () => {
  const link = (e: Estimate) => {
    const summary = groupByBuilding([spot('Main', 1, e)]).get('weldon')!;
    return createElement(PlanLink, { summary, doors: { focus: createFloorFocus(), open: () => {} } });
  };
  expect(renderToStaticMarkup(link(estimate(62)))).toContain('data-floor="Main"');
  // Nobody counts free seats, so it doesn't promise to show them.
  expect(read(link(estimate(62)))).toBe('Main floor Where a seat is likely');
  expect(read(link(estimate(null)))).toBe('Main floor Where the seats are');
});
