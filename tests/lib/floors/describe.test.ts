import { describe, expect, it } from 'vitest';
import { areaFacts, areaRows } from '@/lib/floors/describe';
import type { FloorPlan, PlanArea } from '@/lib/floors/types';

const area = (id: string, seats: number, over: Partial<PlanArea> = {}): PlanArea => ({ id, name: id, seating: 'tables', pieces: [['table', 0, 0, 0, 4, 1, seats]], ...over });

describe('an area in words', () => {
  it('counts its seats, and says about when nobody drew them', () => {
    expect(areaFacts(area('a', 24), { basis: 'furniture' })).toBe('24 seats at tables');
    expect(areaFacts(area('a', 24), { basis: 'plan' })).toBe('About 24 seats at tables');
    expect(areaFacts(area('a', 1, { seating: 'carrels' }), { basis: 'furniture' })).toBe('1 single desk');
  });

  it('adds what matters to someone choosing a seat', () => {
    expect(areaFacts(area('a', 90, { seating: 'carrels', outlets: 'most', window: true, noise: 'silent' }), { basis: 'furniture' })).toBe('90 single desks, outlets, by a window, silent');
    expect(areaFacts(area('a', 8, { seating: 'bench', outlets: 'none', noise: 'social' }), { basis: 'furniture' })).toBe('8 seats on benches, no outlets, talking is fine');
  });
});

describe('the list of areas', () => {
  it('has the best chance first, then the most seats, then those without an estimate', () => {
    const plan = { areas: [area('none', 90), area('small', 4), area('best', 4), area('large', 40)] } as unknown as FloorPlan;
    const rows = areaRows(plan, new Map([['small', 0.2], ['large', 0.2], ['best', 0.6]]));
    expect(rows.map(r => [r.area.id, r.chance])).toEqual([['best', 0.6], ['large', 0.2], ['small', 0.2], ['none', null]]);
  });
});
