import { describe, expect, test } from 'vitest';
import { chanceAt } from '@/lib/estimate/chance';
import type { Taken } from '@/lib/floors/crowd';
import { chanceByArea, chanceByPoint, heatGrid, strengthByPoint } from '@/lib/floors/heat';
import type { FloorPlan, PlanArea, XY } from '@/lib/floors/types';

const box = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** Rows of single chairs a metre apart. */
const block = (x: number, y: number, cols: number, rows: number): PlanArea['pieces'] =>
  Array.from({ length: cols * rows }, (_, i) => ['chair', x + (i % cols), y + Math.floor(i / cols), 0, 0.5, 0.5, 1]);
const area = (id: string, pieces: PlanArea['pieces'], over: Partial<PlanArea> = {}): PlanArea => ({ id, name: id, seating: 'carrels', pieces, ...over });

const PLAN: FloorPlan = {
  floor: 'Main', basis: 'plan', outline: box(-10, -5, 90, 45), walls: [], sources: [],
  blocks: [{ kind: 'stairs', ring: box(2, 6.5, 6, 9) }, { kind: 'shelves', ring: box(20, 0, 24, 4) }],
  areas: [
    area('big', block(0, 0, 8, 6)),
    area('small', block(40, 0, 2, 1)),
    area('beside', block(9, 0, 4, 6)),
    area('room', block(0, 30, 6, 4), { room: box(-1, 29, 7, 34) }),
    area('next-door', block(9, 30, 6, 4)),
    area('hall', block(60, 20, 20, 10), { seating: 'lecture', room: box(58, 18, 82, 32) }),
  ],
  rooms: [{ eid: 1, ring: box(-9, -1, -6, 3) }],
};
const all = (taken: number, over: Record<string, number> = {}): Taken => new Map(PLAN.areas.map(a => [a.id, over[a.id] ?? taken]));
const grid = heatGrid(PLAN);
const at = (values: Float32Array, [x, y]: XY): number => values[Math.floor((y - grid.y) * grid.perMetre) * grid.cols + Math.floor((x - grid.x) * grid.perMetre)];

describe('chanceByArea', () => {
  test('is the same rule as for a floor: a floor that is full to the same degree all over has one chance', () => {
    const c = chanceByArea(PLAN, all(0.9));
    for (const id of ['big', 'small', 'beside', 'room', 'next-door']) expect(c.get(id), id).toBeCloseTo(chanceAt(0.9), 5);
  });

  test('shared tables are harder than single desks, and dividers on them help', () => {
    const plan = (over: Partial<PlanArea>): FloorPlan => ({ ...PLAN, areas: PLAN.areas.map(a => (a.id === 'room' ? { ...a, ...over } : a)) });
    const [desks, divided, tables] = [{}, { seating: 'tables', divided: true }, { seating: 'tables' }].map(over => plan(over as Partial<PlanArea>));
    const byArea = (p: FloorPlan) => chanceByArea(p, all(0.7)).get('room')!;
    expect(byArea(desks)).toBeCloseTo(chanceAt(0.7), 5);
    expect(byArea(tables)).toBeCloseTo(chanceAt(0.7, 1), 5);
    expect(byArea(divided)).toBeLessThan(byArea(desks));
    expect(byArea(divided)).toBeGreaterThan(byArea(tables));
    const byPoint = (p: FloorPlan) => at(chanceByPoint(heatGrid(p), all(0.7)), [3, 32]);
    expect(byPoint(tables)).toBeCloseTo(byArea(tables), 3);
    expect(byPoint(desks)).toBeCloseTo(byArea(desks), 3);
  });

  test('goes from sure to hopeless with the crowd', () => {
    const chances = [0, 0.3, 0.6, 0.9, 0.98].map(t => chanceByArea(PLAN, all(t)).get('big')!);
    expect(chances).toEqual([...chances].sort((a, b) => b - a));
    expect(chances[0]).toBeGreaterThan(0.99);
    expect(chances.at(-1)!).toBeLessThan(0.15);
  });

  test('free seats a few steps away help, but not through the walls of a room', () => {
    const full = chanceByArea(PLAN, all(0.95));
    const free = chanceByArea(PLAN, all(0.95, { beside: 0.2, 'next-door': 0.2 }));
    expect(free.get('big')!).toBeGreaterThan(full.get('big')! + 0.1);
    expect(free.get('room')).toBe(full.get('room'));
    expect(free.get('small')).toBe(full.get('small')); // too far away
  });

  test('two parts of one room share what is free in it', () => {
    const ring = box(-1, 29, 16, 34);
    const shared: FloorPlan = { ...PLAN, areas: PLAN.areas.map(a => (a.id === 'room' || a.id === 'next-door' ? { ...a, room: ring } : a)) };
    const chances = (nextDoor: number) => chanceByArea(shared, all(0.95, { 'next-door': nextDoor })).get('room')!;
    expect(chances(0.2)).toBeGreaterThan(chances(0.95) + 0.1);
  });

  test('a lecture hall is free or it has a class, however many seats it has', () => {
    expect(chanceByArea(PLAN, all(0.9)).get('hall')).toBeCloseTo(0.1);
  });

  test('areas without an estimate are left out', () => {
    expect([...chanceByArea(PLAN, new Map([['small', 0.5]])).keys()]).toEqual(['small']);
    expect(chanceByArea(PLAN, new Map()).size).toBe(0);
  });

  test('seats that are kept for others change nothing for those beside them', () => {
    const open = PLAN.areas.filter(a => a.id !== 'big');
    const taken = new Map([['beside', 0.8]]);
    expect(chanceByArea(PLAN, taken).get('beside')).toBeCloseTo(chanceByArea({ ...PLAN, areas: open }, taken).get('beside')!);
  });
});

describe('the grid', () => {
  const strength = strengthByPoint(grid, all(0.9));
  const values = chanceByPoint(grid, all(0.9, { room: 0.1 }));

  test('covers the floor', () => {
    expect([grid.x, grid.y, grid.cols, grid.rows]).toEqual([-10, -5, 300, 150]);
  });

  test('is strong by the seats and gone away from them', () => {
    expect(at(strength, [4.4, 2.4])).toBe(1);
    expect(at(strength, [43, 0])).toBeGreaterThan(0);
    expect(at(strength, [43, 0])).toBeLessThan(1);
    expect(at(strength, [30, 20])).toBe(0);
  });

  test('has no colour round seats that are kept for others, however near the open ones are', () => {
    const some = strengthByPoint(grid, new Map([['big', 0.5]]));
    expect(at(some, [4.4, 2.4])).toBe(1);
    expect(at(some, [12, 2])).toBe(0); // among the seats beside them
    expect(strengthByPoint(grid, new Map()).every(s => s === 0)).toBe(true);
  });

  test('stops at a wall, and comes through a door in it', () => {
    const walled = strengthByPoint(heatGrid({ ...PLAN, walls: [[-1, 5.6, 1, 5.6], [3, 5.6, 8, 5.6]] }), all(0.9));
    expect(at(strength, [0, 6.3])).toBeGreaterThan(0.9);
    expect(at(walled, [0, 5.3])).toBe(1);
    expect(at(walled, [-0.5, 6.3])).toBeLessThan(0.5);
    expect(at(walled, [5.5, 6.3])).toBe(0);
    expect(at(walled, [1.9, 6.3])).toBeGreaterThan(0.9); // in the doorway
  });

  test('leaves out stairs and bookable rooms, not shelves', () => {
    expect(at(strength, [4, 7])).toBe(0);
    expect(at(strength, [4, 6.3])).toBeGreaterThan(0.9); // just before the stairs
    expect(at(strength, [-6.5, 1])).toBe(0);
    const shelves = heatGrid({ ...PLAN, blocks: [{ kind: 'shelves', ring: box(2, 6.5, 6, 9) }] });
    expect(at(strengthByPoint(shelves, all(0.9)), [4, 7])).toBeGreaterThan(0.5);
  });

  test('gives the same chances as the list of areas', () => {
    const c = chanceByArea(PLAN, all(0.9, { room: 0.1 }));
    for (const [id, p] of [['small', [40.5, 0]], ['hall', [70, 25]]] as [string, XY][]) expect(at(values, p), id).toBeCloseTo(c.get(id)!, 1);
  });

  test('a room keeps its free seats to itself', () => {
    expect(at(values, [6.8, 31.5])).toBeGreaterThan(0.9); // inside, by the wall
    expect(at(values, [8, 31.5])).toBeLessThan(0.5); // outside, a metre away
  });

  test('has no value where there is no estimate to go by', () => {
    const some = chanceByPoint(grid, new Map([['big', 0.5]]));
    expect(at(some, [4, 2])).toBeGreaterThan(0.5);
    expect(at(some, [70, 25])).toBe(-1);
    expect(at(some, [40.5, 0])).toBe(-1);
  });
});
