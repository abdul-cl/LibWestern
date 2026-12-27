import { describe, expect, test } from 'vitest';
import { boxesOf, fill, row, seatPoints, seatsIn } from '@/lib/floors/pieces';
import type { Piece, XY } from '@/lib/floors/types';
import { pointInPolygon } from '@/lib/map/geo';

const rounded = (points: XY[]) => points.map(([x, y]): XY => [Math.round(x * 100) / 100 + 0, Math.round(y * 100) / 100 + 0]);

describe('seatPoints', () => {
  test('a table seats people along both long sides', () => {
    expect(rounded(seatPoints(['table', 10, 5, 0, 4, 1.2, 4]))).toEqual([[9, 5.9], [11, 5.9], [9, 4.1], [11, 4.1]]);
  });

  test('an odd seat goes to the front', () => {
    const points = seatPoints(['table', 0, 0, 0, 3, 1, 3]);
    expect(points.filter(([, y]) => y > 0)).toHaveLength(2);
    expect(points.filter(([, y]) => y < 0)).toHaveLength(1);
  });

  test('turning goes clockwise seen from above, so the front of a desk turned 90 degrees faces left', () => {
    expect(rounded(seatPoints(['desk', 0, 0, 90, 1, 0.6, 1]))).toEqual([[-0.6, 0]]);
  });

  test('sofas and chairs are sat on, a counter has its stools in front', () => {
    expect(rounded(seatPoints(['sofa', 2, 2, 0, 3, 0.9, 3]))).toEqual([[1, 2], [2, 2], [3, 2]]);
    expect(rounded(seatPoints(['armchair', 2, 2, 30, 0.8, 0.8, 1]))).toEqual([[2, 2]]);
    expect(seatPoints(['bar', 0, 0, 0, 6, 0.5, 8]).every(([, y]) => y > 0.25)).toBe(true);
  });

  test('a round table has its seats evenly around it, a booth inside it', () => {
    const round = seatPoints(['round', 0, 0, 0, 1.2, 1.2, 5]);
    expect(round).toHaveLength(5);
    for (const [x, y] of round) expect(Math.hypot(x, y)).toBeCloseTo(0.9);
    for (const [x, y] of seatPoints(['booth', 0, 0, 0, 1.4, 1.8, 4])) expect(Math.abs(x) < 0.7 && Math.abs(y) < 0.9).toBe(true);
  });
});

test('boxesOf draws one chair for every seat that needs one', () => {
  expect(boxesOf(['table', 0, 0, 0, 4, 1.2, 6]).filter(b => b.part === 'seat')).toHaveLength(6);
  expect(boxesOf(['sofa', 0, 0, 0, 3, 0.9, 3]).filter(b => b.part === 'seat')).toHaveLength(1);
  expect(boxesOf(['round', 0, 0, 0, 1.2, 1.2, 4]).find(b => b.part === 'top')).toMatchObject({ round: true });
});

test('row repeats pieces at even steps', () => {
  expect(row(3, 2, 0, ['chair', 0, 1, 0, 0.5, 0.5, 1])).toEqual([
    ['chair', 0, 1, 0, 0.5, 0.5, 1],
    ['chair', 2, 1, 0, 0.5, 0.5, 1],
    ['chair', 4, 1, 0, 0.5, 0.5, 1],
  ]);
});

describe('fill', () => {
  const room: XY[] = [[0, 0], [20, 0], [20, 12], [0, 12]];
  const corner: XY[] = [[0, 0], [16, 0], [16, 6], [6, 6], [6, 16], [0, 16]];

  test.each<[Parameters<typeof fill>[1], number]>([['tables', 48], ['carrels', 30], ['booths', 24], ['lounge', 18], ['bar', 12], ['bench', 10], ['lecture', 90]])(
    '%s: puts exactly %i seats in, all of them inside', (seating, seats) => {
      const pieces = fill(room, seating, seats);
      expect(seatsIn(pieces)).toBe(seats);
      for (const piece of pieces) for (const p of seatPoints(piece)) expect(pointInPolygon(p, room), `${piece}`).toBe(true);
    });

  test('stays inside an L-shaped area and keeps the furniture apart', () => {
    const pieces = fill(corner, 'tables', 36);
    expect(seatsIn(pieces)).toBe(36);
    for (const [, x, y] of pieces) expect(pointInPolygon([x, y], corner)).toBe(true);
    const apart = (a: Piece, b: Piece) => Math.hypot(a[1] - b[1], a[2] - b[2]);
    pieces.forEach((a, i) => pieces.slice(i + 1).forEach(b => expect(apart(a, b)).toBeGreaterThan(1)));
  });

  test('follows the turn it is given', () => {
    const turned = fill([[0, -10], [10, 0], [0, 10], [-10, 0]], 'tables', 24, 45);
    expect(seatsIn(turned)).toBe(24);
    expect(turned.every(p => p[3] === 45)).toBe(true);
  });

  test('says so when the seats cannot fit', () => {
    expect(() => fill([[0, 0], [3, 0], [3, 3], [0, 3]], 'tables', 60)).toThrow(/fit/);
  });
});
