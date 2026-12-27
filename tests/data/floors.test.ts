import { describe, expect, test } from 'vitest';
import { FLOOR_PLANS } from '@/data/floors';
import { catalogueFloors, MAPPED, problemsIn, seatMismatches } from './floorProblems';

describe.each(Object.entries(FLOOR_PLANS))('the floor plans of %s', (id, load) => {
  test('make sense: inside the building, with every seat somewhere people can sit and every study room there', async () => {
    const plans = await load();
    expect(plans.buildingId).toBe(id);
    expect(problemsIn(plans)).toEqual([]);
  });

  test('are of the floors in the catalogue, with about as many seats', async () => {
    const plans = await load();
    expect(plans.floors.map(f => f.floor).sort()).toEqual([...catalogueFloors(id).keys()].sort());
    expect(seatMismatches(plans)).toEqual([]);
  });
});

test('every study building on the map has them', () => {
  expect(Object.keys(FLOOR_PLANS).sort()).toEqual([...MAPPED].sort());
});
