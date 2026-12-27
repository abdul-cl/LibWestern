import { row } from '@/lib/floors/pieces';
import type { FloorPlan, Piece } from '@/lib/floors/types';
import { GROUND_WALLS, OUTLINE } from './walls';

/** Cubicles back to back, in lines down the page: `x` is where the two lines of a pair meet, `y` the middle of the first cubicle. */
export const cubicles = (xs: number[], y: number, count: number): Piece[] =>
  xs.flatMap(x => row(count, 0, 0.98, ['desk', x - 0.37, y, 90, 0.95, 0.72, 1], ['desk', x + 0.37, y, -90, 0.95, 0.72, 1]));

/** Six tables with their short end at the big curved windows, two at each corner window and three a little further in. */
export const WINDOW_TABLES: Piece[] = [
  ['table', -24, -6.55, 20, 1.9, 1.1, 4], ['table', -24.9, -4.2, 20, 1.9, 1.1, 4], ['table', -25.4, -1.2, 0, 1.9, 1.1, 4],
  ['table', -25.4, 1.2, 0, 1.9, 1.1, 4], ['table', -24.9, 4.2, -20, 1.9, 1.1, 4], ['table', -24, 6.55, -20, 1.9, 1.1, 4],
  ...[-15, -12.2, 12.2, 15].map((y): Piece => ['table', -23.7, y, 0, 1.9, 1.1, 4]), ...row(3, 0, 3.1, ['table', -22, -3.1, 90, 1.9, 1.1, 4]),
];

/** Twelve desks of the Collaborative Learning Centre: a low screen with two arms at each end, and desks on both sides of all of it. */
const deskGroup = (x: number, y: number): Piece[] => [
  ['desk', x - 0.37, y, 90, 2.9, 0.7, 2], ['desk', x + 0.37, y, -90, 2.9, 0.7, 2],
  ...([[1, 1], [1, -1], [-1, 1], [-1, -1]] as const).flatMap(([i, j]): Piece[] => [
    ['desk', x + i * 1.06, y + j * 1.68, i * j * 30 + (j > 0 ? 180 : 0), 1.4, 0.7, 1],
    ['desk', x + i * 0.68, y + j * 2.32, i * j * 30 + (j > 0 ? 0 : 180), 1.4, 0.7, 1],
  ]),
];

// Walls and rooms from the 2017 plan. A row of cubicles, two tables by the Collaborative Learning Centre and the window tables stand where the
// Libraries' photos show them. The rest is laid out like them: which block has cubicles and which has tables, and how many, is a guess.
export const GROUND: FloorPlan = {
  floor: 'Ground',
  basis: 'plan',
  outline: OUTLINE,
  walls: GROUND_WALLS,
  blocks: [
    { kind: 'stairs', ring: [[-20.7, -20.6], [-17.8, -20.6], [-17.8, -14.6], [-20.7, -14.6]] },
    { kind: 'stairs', ring: [[-20.7, 14.6], [-17.8, 14.6], [-17.8, 20.6], [-20.7, 20.6]] },
    {
      kind: 'solid', label: 'Staff offices',
      ring: [
        [-17.8, -20.6], [20.5, -20.6], [20.5, -17.3], [14.9, -17.3], [14.9, -12.7], [13.2, -12.7], [13.2, -8.4], [-9.7, -8.4], [-9.7, -12.5], [-11.3, -12.5],
        [-11.3, -9.2], [-18.4, -9.2], [-18.4, -13.8], [-17.8, -14.4],
      ],
    },
    { kind: 'washrooms', ring: [[15.1, -17.2], [20.5, -17.2], [20.5, -5.7], [15.1, -5.7]], label: 'Washrooms' },
    { kind: 'shelves', ring: [[15.3, 2.9], [20.5, 2.9], [20.5, 5.2], [15.3, 5.2]] },
    { kind: 'lift', ring: [[15.4, 5.4], [18.1, 5.4], [18.1, 11.5], [15.4, 11.5]], label: 'Elevators' },
    { kind: 'solid', ring: [[12.1, 11.6], [17.9, 11.6], [17.9, 15.4], [12.1, 15.4]] },
    { kind: 'stairs', ring: [[18.1, 13.6], [20, 13.6], [20, 15.4], [18.1, 15.4]] },
    { kind: 'stairs', ring: [[12.2, 15.6], [20.5, 15.6], [20.5, 20.6], [12.2, 20.6]], label: 'Stairs' },
    { kind: 'solid', ring: [[8.7, 18.4], [12.1, 18.4], [12.1, 20.6], [8.7, 20.6]] },
    { kind: 'solid', ring: [[-17.7, 17.1], [-15.8, 17.1], [-15.8, 20.6], [-17.7, 20.6]] },
  ],
  areas: [
    {
      id: 'office-cubicles', name: 'Cubicles by the staff offices', seating: 'carrels', outlets: 'most',
      pieces: cubicles([-8.6, -5.55, -2.5, 0.55, 3.6, 6.65, 9.7], -5.85, 6),
    },
    {
      id: 'middle-cubicles', name: 'Cubicles in the middle', seating: 'carrels', outlets: 'most',
      pieces: [...cubicles([-7.3, -4.25], 1.75, 6), ...row(6, 0, 0.98, ['desk', -1.57, 1.75, 90, 0.95, 0.72, 1])],
    },
    {
      id: 'window-side-cubicles', name: 'Cubicles on the window side', seating: 'carrels', outlets: 'most',
      pieces: [...cubicles([-16.65, -13.55], -5.85, 6), ...cubicles([-16.65, -13.55], 1.75, 6)],
    },
    { id: 'window-tables', name: 'Tables by the big windows', seating: 'tables', window: true, pieces: WINDOW_TABLES },
    {
      id: 'centre-tables', name: 'Tables by the Collaborative Learning Centre', seating: 'tables',
      pieces: row(4, 3.3, 0, ['table', 2.1, 3.2, 90, 2, 1.1, 4], ['table', 2.1, 6, 90, 2, 1.1, 4]),
    },
    {
      id: 'corner-tables', name: 'Tables in the north-west corner', seating: 'tables',
      pieces: row(3, 3.1, 0, ['table', -14.1, 11.7, 90, 2, 1.1, 4], ['table', -14.1, 14.9, 90, 2, 1.1, 4], ['table', -14.1, 18.2, 90, 2, 1.1, 4]),
    },
    {
      id: 'elevator-cubicles', name: 'Cubicles between washrooms and elevators', seating: 'carrels', outlets: 'most',
      pieces: cubicles([17.9], -4.5, 5),
    },
    {
      id: 'centre-desks', name: 'Collaborative Learning Centre desks', seating: 'tables', outlets: 'most', noise: 'social',
      room: [[-6.3, 9.5], [9.7, 9.5], [9.7, 16.3], [8.5, 16.3], [8.5, 20.6], [-6.3, 20.6]],
      pieces: [...deskGroup(-0.8, 12.9), ...deskGroup(3.4, 12.9), ...deskGroup(7.6, 12.9)],
    },
  ],
  rooms: [
    { eid: 9353, ring: [[4.55, 17.3], [7.05, 17.3], [7.05, 20.5], [4.55, 20.5]] },
    { eid: 9354, ring: [[-0.25, 17.3], [2.25, 17.3], [2.25, 20.5], [-0.25, 20.5]] },
    { eid: 9355, ring: [[-6.2, 16.5], [-3.1, 16.5], [-3.1, 19], [-6.2, 19]] },
    { eid: 9356, ring: [[-6.2, 13.2], [-3.1, 13.2], [-3.1, 15.7], [-6.2, 15.7]] },
    { eid: 9357, ring: [[-6.2, 9.9], [-3.1, 9.9], [-3.1, 12.4], [-6.2, 12.4]] },
  ],
  marks: [{ at: [20.8, 9.3], label: 'To the Stacks' }],
  sources: [
    { name: "Western Libraries' space master plan, 2017 (page 27)", url: 'https://www.lib.uwo.ca/files/spacemasterplan/spacemasterplan.pdf' },
    { name: "Taylor's study space page, with photos", url: 'https://www.lib.uwo.ca/taylor/studyspace.html' },
    { name: "Taylor's tables on the booking site", url: 'https://calendar.lib.uwo.ca/reserve/taylor' },
  ],
};
