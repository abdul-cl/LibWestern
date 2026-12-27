// A floor's areas in words. Pure.
import { areaSeats } from './plan';
import type { FloorPlan, PlanArea, Seating } from './types';

const SEATS: Record<Seating, [one: string, many: string]> = {
  tables: ['seat at a table', 'seats at tables'],
  carrels: ['single desk', 'single desks'],
  booths: ['seat in a booth', 'seats in booths'],
  bar: ['seat at a counter', 'seats at counters'],
  lounge: ['soft seat', 'soft seats'],
  bench: ['seat on a bench', 'seats on benches'],
  lecture: ['lecture hall seat', 'lecture hall seats'],
};

/** "24 seats in booths, no outlets", "About 90 single desks, outlets, by a window, silent". */
export function areaFacts(area: PlanArea, plan: Pick<FloorPlan, 'basis'>): string {
  const seats = areaSeats(area);
  const count = plan.basis === 'furniture' ? String(seats) : `About ${seats}`;
  const facts = [`${count} ${SEATS[area.seating][seats === 1 ? 0 : 1]}`];
  if (area.outlets) facts.push(area.outlets === 'most' ? 'outlets' : 'no outlets');
  if (area.window) facts.push('by a window');
  if (area.noise) facts.push(area.noise === 'social' ? 'talking is fine' : area.noise);
  return facts.join(', ');
}

/** "Main floor", "2nd floor", but "Mezzanine" and "Stacks 3". */
export const floorTitle = (floor: string): string => (/^(\d+(st|nd|rd|th)|main|ground|lower ground|upper)$/i.test(floor) ? `${floor} floor` : floor);

/** What the plan was drawn from, for people to judge it by. */
export const BASIS_WORDS: Record<FloorPlan['basis'], string> = {
  furniture: 'Drawn from a plan or photos that show the furniture, so most tables and chairs are about where they really are. The rest is our guess.',
  plan: 'Walls and rooms are from a floor plan. The furniture stands where photos show it, and is our own guess where there are none.',
  sketch: 'There is no full public plan of this floor. This is a sketch from photos and descriptions, inside the real outline of the building.',
};

export interface AreaRow {
  area: PlanArea;
  /** The chance (0-1) of a free seat there. Null without an estimate. */
  chance: number | null;
}

/** A floor's areas, the best chance first, then the most seats. */
export function areaRows(plan: FloorPlan, chances: ReadonlyMap<string, number>): AreaRow[] {
  return plan.areas
    .map((area): AreaRow => ({ area, chance: chances.get(area.id) ?? null }))
    .sort((a, b) => (b.chance ?? -1) - (a.chance ?? -1) || areaSeats(b.area) - areaSeats(a.area));
}
