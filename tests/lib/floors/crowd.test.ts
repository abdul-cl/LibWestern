import { describe, expect, test } from 'vitest';
import { type Crowd, placesPerSeat, spread } from '@/lib/floors/crowd';
import { areaSeats } from '@/lib/floors/plan';
import type { PlanArea, Seating } from '@/lib/floors/types';

const chairs = (n: number): PlanArea['pieces'] => Array.from({ length: n }, (_, i) => ['chair', i, 0, 0, 0.5, 0.5, 1]);
const area = (id: string, seating: Seating = 'tables', over: Partial<PlanArea> = {}): PlanArea => ({ id, name: id, seating, pieces: chairs(20), ...over });
const crowd = (over: Partial<Crowd> = {}): Crowd => ({ share: 0.6, noise: 'social', hour: 12, ...over });

/** The share of all the places in some areas that is taken. */
function together(areas: PlanArea[], taken: ReadonlyMap<string, number>): number {
  const places = (a: PlanArea) => areaSeats(a) * placesPerSeat(a);
  return areas.reduce((s, a) => s + places(a) * taken.get(a.id)!, 0) / areas.reduce((s, a) => s + places(a), 0);
}

describe('spread', () => {
  const areas = [area('carrels', 'carrels', { outlets: 'most', window: true, pieces: chairs(40) }), area('tables'), area('benches', 'bench', { outlets: 'none' }), area('chairs', 'lounge')];

  test('the areas together come to the share of their spot that is taken', () => {
    for (const share of [0.02, 0.3, 0.6, 0.9, 0.98]) expect(together(areas, spread(areas, crowd({ share })))).toBeCloseTo(share, 3);
  });

  test('good seats go before poor ones, which matters less and less as the place fills', () => {
    const at = (share: number) => spread(areas, crowd({ share }));
    for (const share of [0.2, 0.5, 0.9]) {
      const t = at(share);
      expect(t.get('carrels')!).toBeGreaterThan(t.get('tables')!);
      expect(t.get('tables')!).toBeGreaterThan(t.get('benches')!);
    }
    const gap = (share: number) => at(share).get('carrels')! - at(share).get('benches')!;
    expect(gap(0.5)).toBeGreaterThan(gap(0.98) * 2);
  });

  test('armchairs are wanted where people talk and left over where they work', () => {
    const social = spread(areas, crowd());
    const silent = spread(areas, crowd({ noise: 'silent' }));
    expect(social.get('chairs')!).toBeGreaterThan(social.get('tables')!);
    expect(silent.get('chairs')!).toBeLessThan(silent.get('tables')!);
  });

  test('a quieter room than the rest fills sooner, a louder one later', () => {
    const rooms = [area('same'), area('quiet', 'tables', { noise: 'silent' }), area('loud', 'tables', { noise: 'social' })];
    const t = spread(rooms, crowd({ noise: 'quiet' }));
    expect(t.get('quiet')!).toBeGreaterThan(t.get('same')!);
    expect(t.get('loud')!).toBeLessThan(t.get('same')!);
  });

  test('what was counted there says more than what kind of seats they are, by the hour', () => {
    // Benches with outlets that were nearly always full, except in the morning, next to carrels hardly anyone used.
    const odd = [area('bench', 'bench', { counted: [0.02, 0.55, 0.55, 0.55] }), area('carrel', 'carrels', { counted: [0.4, 0.1, 0.1, 0.1] }), area('other')];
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
});
