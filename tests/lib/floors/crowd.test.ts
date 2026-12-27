import { describe, expect, test } from 'vitest';
import { crowdOn, placesPerSeat, spread, type Crowd } from '@/lib/floors/crowd';
import { areaSeats } from '@/lib/floors/plan';
import type { FloorPlan, PlanArea, Seating } from '@/lib/floors/types';
import type { SpotView } from '@/lib/service';

const chairs = (n: number): PlanArea['pieces'] => Array.from({ length: n }, (_, i) => ['chair', i, 0, 0, 0.5, 0.5, 1]);
const area = (id: string, seating: Seating = 'tables', over: Partial<PlanArea> = {}): PlanArea => ({ id, name: id, seating, pieces: chairs(20), ...over });
const planOf = (...areas: PlanArea[]): FloorPlan => ({ floor: 'Main', basis: 'plan', outline: [], walls: [], blocks: [], rooms: [], sources: [], areas });
const crowd = (over: Partial<Crowd> = {}): Crowd => ({ seats: 0.6, hall: null, noise: 'social', hour: 12, ...over });

/** The share of all the places on a floor that is taken. */
function together(plan: FloorPlan, taken: ReadonlyMap<string, number>): number {
  const places = (a: PlanArea) => areaSeats(a) * placesPerSeat(a);
  const areas = plan.areas.filter(a => taken.has(a.id) && !a.onlyFor && a.seating !== 'lecture');
  return areas.reduce((s, a) => s + places(a) * taken.get(a.id)!, 0) / areas.reduce((s, a) => s + places(a), 0);
}

describe('spread', () => {
  const plan = planOf(
    area('carrels', 'carrels', { outlets: 'most', window: true, pieces: chairs(40) }), area('tables'), area('benches', 'bench', { outlets: 'none' }), area('chairs', 'lounge'),
  );

  test('the areas together come to the share of the floor that is taken', () => {
    for (const seats of [0.02, 0.3, 0.6, 0.9, 0.98]) expect(together(plan, spread(plan, crowd({ seats })))).toBeCloseTo(seats, 3);
  });

  test('good seats go before poor ones, which matters less and less as the floor fills', () => {
    const at = (seats: number) => spread(plan, crowd({ seats }));
    for (const seats of [0.2, 0.5, 0.9]) {
      const t = at(seats);
      expect(t.get('carrels')!).toBeGreaterThan(t.get('tables')!);
      expect(t.get('tables')!).toBeGreaterThan(t.get('benches')!);
    }
    const gap = (seats: number) => at(seats).get('carrels')! - at(seats).get('benches')!;
    expect(gap(0.5)).toBeGreaterThan(gap(0.98) * 2);
  });

  test('armchairs are wanted where people talk and left over where they work', () => {
    const social = spread(plan, crowd());
    const silent = spread(plan, crowd({ noise: 'silent' }));
    expect(social.get('chairs')!).toBeGreaterThan(social.get('tables')!);
    expect(silent.get('chairs')!).toBeLessThan(silent.get('tables')!);
  });

  test('a quieter room than its floor fills sooner, a louder one later', () => {
    const rooms = planOf(area('same'), area('quiet', 'tables', { noise: 'silent' }), area('loud', 'tables', { noise: 'social' }));
    const t = spread(rooms, crowd({ noise: 'quiet' }));
    expect(t.get('quiet')!).toBeGreaterThan(t.get('same')!);
    expect(t.get('loud')!).toBeLessThan(t.get('same')!);
  });

  test('what was counted there says more than what kind of seats they are, by the hour', () => {
    // Benches with outlets that were nearly always full, except in the morning, next to carrels hardly anyone used.
    const odd = planOf(area('bench', 'bench', { counted: [0.02, 0.55, 0.55, 0.55] }), area('carrel', 'carrels', { counted: [0.4, 0.1, 0.1, 0.1] }), area('other'));
    const noon = spread(odd, crowd({ hour: 12 }));
    expect(noon.get('bench')!).toBeGreaterThan(noon.get('carrel')! + 0.3);
    const morning = spread(odd, crowd({ hour: 9 }));
    expect(morning.get('bench')!).toBeLessThan(morning.get('carrel')! - 0.3);
    // Between two counts, something in between; before the first and after the last, that one.
    const at = (hour: number) => spread(odd, crowd({ hour })).get('bench')!;
    expect(at(10.5)).toBeGreaterThan(at(9));
    expect(at(10.5)).toBeLessThan(at(12));
    expect(at(6)).toBe(at(9));
    expect(at(23)).toBe(at(18));
  });

  test('seats for some people only follow the floor but are not part of its share', () => {
    const club = planOf(area('all'), area('club', 'carrels', { onlyFor: 'club members', pieces: chairs(200) }));
    const t = spread(club, crowd({ seats: 0.5 }));
    expect(t.get('all')!).toBeCloseTo(0.5, 5);
    expect(t.get('club')!).toBeGreaterThan(0.5);
  });

  test('a lecture hall is as taken as its own estimate says, and leaves the rest of the floor alone', () => {
    const halls = planOf(area('hall', 'lecture', { pieces: chairs(300) }), area('tables'));
    const t = spread(halls, crowd({ seats: 0.4, hall: 0.9 }));
    expect(t.get('hall')).toBe(0.9);
    expect(t.get('tables')!).toBeCloseTo(0.4, 5);
  });

  test('without an estimate there is nothing to spread', () => {
    expect(spread(plan, crowd({ seats: null })).size).toBe(0);
    expect([...spread(planOf(area('hall', 'lecture'), area('tables')), crowd({ seats: null, hall: 0.3 }))]).toEqual([['hall', 0.3]]);
  });
});

describe('crowdOn', () => {
  const view = (floor: string, over: Partial<SpotView['spot']>, taken?: number): SpotView =>
    ({ spot: { floor, kind: 'informal', profile: 'faculty-lounge', noise: 'quiet', ...over }, estimate: { taken } }) as SpotView;
  const views = [
    view('Main', { kind: 'bookable-room', noise: 'social' }, 1),
    view('Main', { profile: 'lecture-hall', noise: 'silent' }, 0.8), view('Main', {}, 0.3), view('2nd', { noise: 'silent' }, 0.5), view('3rd', { profile: 'lecture-hall' }, 0.7),
  ];

  test('takes the open seats and the lecture hall of the floor, not its rooms', () => {
    expect(crowdOn(views, 'Main', 14)).toEqual({ seats: 0.3, hall: 0.8, noise: 'quiet', hour: 14 });
    expect(crowdOn(views, '3rd', 14)).toEqual({ seats: null, hall: 0.7, noise: 'quiet', hour: 14 });
  });

  test('a floor without an estimate, such as when it is closed, has no crowd', () => {
    expect(crowdOn([view('Main', {})], 'Main', 3)).toMatchObject({ seats: null, hall: null });
  });
});
