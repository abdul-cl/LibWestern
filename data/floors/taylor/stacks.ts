import { row } from '@/lib/floors/pieces';
import type { FloorPlan, PlanArea, PlanBlock, Wall, XY } from '@/lib/floors/types';
import { LONG_WINDOW_WALL, STACKS_WALLS, WINDOW_WALL } from './walls';

const box = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** The shelves by the top wall as far as `x`, `y`, and the big block below them: from `top` to `right`, `bottom`, and on the left down to the stairs. */
const shelves = ([x, y]: XY, [top, right, bottom]: [number, number, number]): PlanBlock[] => [
  { kind: 'shelves', ring: box(22.3, 8.5, x, y), turn: 90 },
  { kind: 'shelves', ring: [[21, top], [right, top], [right, bottom], [24.6, bottom], [24.6, 19.4], [21, 19.4]], turn: 90, label: 'Bookshelves' },
];

/** Tables for four with their short end at the outer wall, one between each two windows. `at` is where, and how many chairs to draw. */
const tables = (at: [x: number, seats: number][], window?: true): PlanArea => ({
  id: 'wall-tables', name: window ? 'Tables along the window wall' : 'Tables along the outer wall', seating: 'tables', outlets: 'most', window,
  pieces: at.map(([x, seats]) => ['table', x, 20.6, 90, 1.9, 1.2, seats]),
});

const nook = (x: number, window?: true): PlanArea => ({
  id: 'reading-nook', name: 'Reading nook', seating: 'lounge', window,
  pieces: [...row(2, 1.1, 0, ['armchair', x, 21, 180, 0.8, 0.8, 1]), ['armchair', x + 2, 20, 90, 0.8, 0.8, 1]],
});

function level(n: number, outline: XY[], walls: Wall[], blocks: PlanBlock[], areas: PlanArea[]): FloorPlan {
  return {
    floor: `Stacks ${n}`,
    basis: 'plan',
    outline,
    walls: [...STACKS_WALLS, ...walls],
    blocks: [...blocks, { kind: 'stairs', ring: box(21, 19.7, 24.6, 21.6), label: 'Stairs' }, { kind: 'lift', ring: box(42.2, 8.4, 45, 10.7), label: 'Elevator' }],
    areas,
    rooms: [],
    marks: [{ at: [20.8, 9.2], label: 'Entrance' }],
    sources: [
      { name: `Western Libraries' space master plan, 2017 (page ${n < 3 ? 27 : 28})`, url: 'https://www.lib.uwo.ca/files/spacemasterplan/spacemasterplan.pdf' },
      { name: "Taylor's study space page, with photos", url: 'https://www.lib.uwo.ca/taylor/studyspace.html' },
      { name: "Ivey students' study spots, 2026", url: 'https://www.ivey.uwo.ca/hba/blog/2026/03/where-western-works-the-best-study-spots-on-campus/' },
    ],
  };
}

/** Levels 1 to 4 have other rooms in the lower right corner. The two above them don't. */
const LOWER: XY[] = [[20.6, 8.2], [45, 8.2], [45, 10.9], [45.4, 10.9], [45.4, 13.1], [37.9, 13.1], [37.9, 22.05], [20.6, 22.05]];
const UPPER: XY[] = [[20.6, 8.2], [45.1, 8.2], [45.1, 10.9], [42.2, 10.9], [42.2, 13.4], [42.6, 13.4], [42.6, 22.05], [20.6, 22.05]];
const BACK_STAIRS: PlanBlock = { kind: 'stairs', ring: box(43, 11.1, 45, 13) };
const steps = (y: number): PlanBlock => ({ kind: 'stairs', ring: box(40.5, y, 42.4, y + 1.2) });

const FOUR_TABLES = tables([[27.35, 4], [30.1, 4], [32.85, 4], [35.6, 3]], true);
const THREE_AND_NOOK = [tables([[30.1, 4], [32.85, 4], [35.6, 4]], true), nook(39.6, true)];

// Walls and shelves from the 2017 plan, which shows no windows on level 1. The tables are from the Libraries' photo of one level. Guessed: that
// the other levels have the same tables, and where the reading nooks of 1, 5 and 6 are and what stands in them.
export const STACKS = {
  1: level(1, LOWER, [[21, 21.8, 37.9, 21.8, 0.4]], [...shelves([37.8, 11], [12, 36.8, 18.6]), BACK_STAIRS], [tables([[27.35, 4], [30.1, 4], [32.85, 4]]), nook(35.1)]),
  2: level(2, LOWER, WINDOW_WALL, [...shelves([39.5, 11.8], [12.7, 36.8, 18.6]), BACK_STAIRS], [FOUR_TABLES]),
  3: level(3, LOWER, WINDOW_WALL, [...shelves([36.7, 11.5], [12.6, 36.7, 17.9]), BACK_STAIRS], [FOUR_TABLES]),
  4: level(4, LOWER, WINDOW_WALL, [...shelves([39.7, 11.4], [12.3, 37, 18.6]), BACK_STAIRS], [FOUR_TABLES]),
  5: level(
    5, UPPER, [...LONG_WINDOW_WALL, [38.1, 20.85, 38.75, 20.85, 0.15], [38.7, 20.85, 38.7, 21.6, 0.15]],
    [...shelves([40.2, 10.9], [11.9, 40.2, 18.6]), steps(15)], THREE_AND_NOOK,
  ),
  6: level(6, UPPER, LONG_WINDOW_WALL, [...shelves([40, 11.1], [12.3, 40, 18.1]), steps(13.4)], THREE_AND_NOOK),
};
