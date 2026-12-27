import { describe, expect, it } from 'vitest';
import { planLabels } from '@/lib/floors/labels';
import type { FloorNow, FloorRoom } from '@/lib/floors/now';
import type { FloorPlan, PlanArea, XY } from '@/lib/floors/types';

const box = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const area = (id: string, x: number, seats: number): PlanArea => ({ id, name: id, seating: 'carrels', pieces: Array.from({ length: seats }, (_, i) => ['desk', x + i, 5, 0, 1, 0.6, 1]) });
const PLAN: FloorPlan = {
  floor: 'Main', basis: 'plan', outline: box(0, 0, 60, 30), walls: [], sources: [],
  blocks: [{ kind: 'stairs', ring: box(0, 20, 4, 24), label: 'Stairs' }, { kind: 'desk', ring: box(10, 20, 30, 28), label: 'Service Desk' }, { kind: 'washrooms', ring: box(40, 20, 44, 24) }],
  areas: [area('few', 0, 3), area('many', 10, 9), area('better', 30, 3)],
  rooms: [{ eid: 7, ring: box(50, 20, 56, 26) }, { eid: 8, ring: box(50, 10, 56, 16) }],
  marks: [{ at: [30, 29], label: 'Entrance' }],
};
const room: FloorRoom = { eid: 7, name: 'Study Room 240', short: '240', seats: 4, state: 'free', time: null };
const now = (chances: Record<string, number>): FloorNow => ({ plan: PLAN, taken: new Map(), chances: new Map(Object.entries(chances)), limits: new Map(), closed: new Map(), rooms: [room] });

describe('the names on a plan', () => {
  const labels = planLabels(now({ few: 0.5, many: 0.5, better: 0.8 }));
  const byRank = [...labels].sort((a, b) => b.rank - a.rank).map(l => l.key);

  it('are of everything that has one', () => {
    expect(labels.map(l => l.key).sort()).toEqual(['area/better', 'area/few', 'area/many', 'block/0', 'block/1', 'mark/0', 'room/7']);
  });

  it('matter in this order: rooms to book, the best places to look, the way in, and then what takes up most of the floor', () => {
    expect(byRank).toEqual(['room/7', 'area/better', 'area/many', 'area/few', 'mark/0', 'block/1', 'block/0']);
  });

  it('go in the middle of what they name, and only those of the seats have to stay within it', () => {
    const at = (key: string) => labels.find(l => l.key === key)!;
    expect(at('room/7').at).toEqual([53, 23]);
    expect(at('area/many').at[0]).toBeCloseTo(14);
    expect(at('area/many').half![0]).toBeCloseTo(4);
    expect(at('block/1').half).toBeUndefined();
  });

  it('are all there on a closed floor, whose seats have no chance to go by', () => {
    expect(planLabels(now({})).map(l => l.key)).toEqual(labels.map(l => l.key));
  });
});
