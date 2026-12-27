import { describe, expect, test } from 'vitest';
import { areaAt, areaExtent, labelAt, partToShow, roomAt, spotOf, toPlan, toWorld } from '@/lib/floors/plan';
import type { FloorPlan, PlanArea, XY } from '@/lib/floors/types';

const area = (id: string, over: Partial<PlanArea> = {}): PlanArea => ({ id, name: id, seating: 'tables', pieces: [], ...over });
const box = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

const PLAN: FloorPlan = {
  floor: 'Main', basis: 'plan', outline: box(0, 0, 40, 30), walls: [], blocks: [], sources: [],
  areas: [
    area('tables', { pieces: [['table', 5, 5, 0, 4, 1.2, 6], ['table', 5, 9, 0, 4, 1.2, 6]] }),
    area('ring', { pieces: [['chair', 20, 5, 0, 0.5, 0.5, 1], ['chair', 26, 11, 0, 0.5, 0.5, 1], ['chair', 20, 17, 0, 0.5, 0.5, 1], ['chair', 14, 11, 0, 0.5, 0.5, 1]] }),
    area('silent', { room: box(30, 0, 40, 10), pieces: [['desk', 35, 5, 0, 1, 0.6, 1]] }),
  ],
  rooms: [{ eid: 7, ring: box(30, 20, 36, 26) }],
};

describe('the part of a floor to open on', () => {
  const seats = (x0: number, y0: number, x1: number, y1: number, size: [number, number]): FloorPlan => ({
    ...PLAN, outline: box(0, 0, ...size), rooms: [], areas: [area('a', { pieces: [['chair', x0, y0, 0, 0.5, 0.5, 1], ['chair', x1, y1, 0, 0.5, 0.5, 1]] })],
  });

  test('is all of it where there are seats or study rooms all over', () => {
    expect(partToShow(PLAN)).toBe(PLAN.outline);
    expect(partToShow({ ...PLAN, areas: [], rooms: [] })).toBe(PLAN.outline);
  });

  test('is where the seats are, with some floor round them, when that is only a corner', () => {
    expect(partToShow(seats(60, 40, 90, 70, [120, 100]))).toEqual(box(39, 25, 111, 85));
    expect(partToShow(seats(60, 40, 140, 84, [200, 100]))).toEqual(box(40, 32, 160, 92));
  });

  test('is all of it where they are over most of its length, though not of its width', () => {
    const long = seats(5, 40, 90, 44, [120, 100]);
    expect(partToShow(long)).toBe(long.outline);
  });

  test('stays on the floor, and never shows much less than all of it', () => {
    expect(partToShow(seats(2, 98, 6, 99, [120, 100]))).toEqual(box(0, 40, 72, 100));
  });

  test('takes in the study rooms', () => {
    const [[, top]] = partToShow({ ...seats(60, 50, 90, 60, [120, 100]), rooms: [{ eid: 7, ring: box(60, 10, 64, 14) }] });
    expect(top).toBe(2);
  });
});

describe('the frame', () => {
  const frame = { x: 100, z: -40, turn: 90 };

  test('turns clockwise seen from above: right on the plan is south on the map', () => {
    const [x, z] = toWorld(frame, [10, 0]);
    expect([Math.round(x), Math.round(z)]).toEqual([100, -30]);
  });

  test('toPlan undoes toWorld', () => {
    const [x, y] = toPlan({ x: -18.7, z: -4.35, turn: -34.74 }, toWorld({ x: -18.7, z: -4.35, turn: -34.74 }, [12.5, -7]));
    expect(x).toBeCloseTo(12.5);
    expect(y).toBeCloseTo(-7);
  });
});

test("an area belongs to the spot it names, else to the floor's first of its kind", () => {
  const here = [{ id: 'hall', profile: 'lecture-hall' }, { id: 'atrium', profile: 'faculty-lounge' }, { id: 'lounge', profile: 'faculty-lounge' }] as const;
  const of = (over: Partial<PlanArea>) => spotOf(area('a', over), here)?.id;
  expect([of({}), of({ seating: 'lecture' }), of({ spot: 'lounge' }), of({ spot: 'elsewhere' })]).toEqual(['atrium', 'hall', 'lounge', undefined]);
  expect(spotOf(area('a'), here.slice(0, 1))).toBeUndefined();
});

test('areaExtent is half of how far its seats go each way', () => {
  const [x, y] = areaExtent(PLAN.areas[1]);
  expect(x).toBeCloseTo(6);
  expect(y).toBeCloseTo(6);
});

describe('areaAt', () => {
  test('finds the area whose seats are nearest', () => {
    expect(areaAt(PLAN, [5, 7])?.id).toBe('tables');
    expect(areaAt(PLAN, [25.5, 10.5])?.id).toBe('ring');
  });

  test('is nothing far from any seat', () => {
    expect(areaAt(PLAN, [10, 28])).toBeNull();
  });

  test('a room is its area all the way to its walls, and no further', () => {
    expect(areaAt(PLAN, [31, 9])?.id).toBe('silent');
    expect(areaAt(PLAN, [35, 10.5])?.id).not.toBe('silent');
  });
});

describe('labelAt', () => {
  test('is in the middle of the seats', () => {
    const [x, y] = labelAt(PLAN.areas[0]);
    expect(x).toBeCloseTo(5);
    expect(y).toBeCloseTo(7);
  });

  test('is by a seat when the middle is nowhere near one', () => {
    const [x, y] = labelAt(PLAN.areas[1]);
    expect(Math.hypot(x - 20, y - 11)).toBeCloseTo(6);
  });

  test('is where the plan says when it says, but never far from its seats', () => {
    const seat: XY = [20, 5];
    const lone = area('lone', { pieces: [['chair', ...seat, 0, 0.5, 0.5, 1]] });
    expect(labelAt({ ...lone, at: [21, 5] })).toEqual([21, 5]);
    const [x, y] = labelAt({ ...lone, at: [20, 9] });
    expect(x).toBeCloseTo(20);
    expect(y).toBeCloseTo(6.6);
  });
});

test('roomAt finds the study room under a point', () => {
  expect(roomAt(PLAN, [33, 22])?.eid).toBe(7);
  expect(roomAt(PLAN, [29, 22])).toBeNull();
});
