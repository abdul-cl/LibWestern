import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan, PlanArea, Wall, XY } from '@/lib/floors/types';

const LIBRARY_SOURCES: FloorPlan['sources'] = [
  { name: "Western Libraries' Space Master Plan, 2017 (page 27)", url: 'https://www.lib.uwo.ca/files/spacemasterplan/spacemasterplan.pdf' },
  { name: "Photos on the Business Library's study space page", url: 'https://www.lib.uwo.ca/business/studyspace.html' },
  { name: "Photo of the main floor on the Business Library's home page", url: 'https://www.lib.uwo.ca/business/index.html' },
];

const LIBRARY: XY[] = [
  [-12.1, -12.3], [14.8, -12.3], [14.8, -6.4], [14, -6.4], [14, -3.6], [7.4, -3.6], [7.4, 5.9], [6.9, 5.9], [6.9, 8.1], [6.3, 8.65], [-14.7, 11.15],
  [-15.9, 10.6], [-16.4, 9.4], [-16.3, 8.4], [-13.4, -11.1], [-12.9, -12],
];

/** The walls of `n` breakout rooms in a row, from one corner to the other. */
function breakouts(n: number, x1: number, y1: number, x2: number, y2: number): Wall[] {
  const across = x2 - x1 > y2 - y1;
  const between = Array.from({ length: n + 1 }, (_, i): Wall => {
    const at = (from: number, to: number) => Math.round((from + ((to - from) * i) / n) * 100) / 100;
    return across ? [at(x1, x2), y1, at(x1, x2), y2, 0.2] : [x1, at(y1, y2), x2, at(y1, y2), 0.2];
  });
  return [...between, ...(across ? [y1, y2].map((y): Wall => [x1, y, x2, y, 0.1]) : [x1, x2].map((x): Wall => [x, y1, x, y2, 0.1]))];
}

const LIBRARY_WALLS: Wall[] = [
  // Round it, with a gap for the door.
  [10.1, -12.3, 14.8, -12.3, 0.4], [14.8, -8.3, 14.8, -6.4, 0.4], [14, -6.4, 14, -3.6, 0.3], [7.4, -3.6, 14, -3.6, 0.3], [7.4, -3.6, 7.4, 5.9, 0.3],
  // The piers along the north windows, the pillar by the Info Desk and the wall at the door.
  [-7.1, -11.75, -7.1, -10.5, 0.45], [0.1, -11.75, 0.1, -10.5, 0.45], [7.35, -11.75, 7.35, -10.5, 0.45], [-3.4, -5.5, -2.8, -5.5, 0.6], [14.5, -12.3, 14.5, -10.4, 0.5],
  [10, -8.3, 14.8, -8.3, 0.4], [10, -6.4, 14, -6.4, 0.5], [7.6, -8.4, 7.6, -6.6, 0.7], [7.3, -6.6, 7.3, -3.6, 0.25],
  [0.6, -5.7, 0.6, -0.4, 0.1], [0.6, -5.7, 3.9, -5.7, 0.1], [4.9, -7.8, 4.9, -4.7, 0.2], [4.9, -7.8, 6, -7.8, 0.2], [4.9, -4.7, 7.3, -4.7, 0.2],
  [4.9, -3.6, 4.9, 5.8, 0.2], [0.5, -0.4, 7.3, -0.4, 0.4], [0.6, 0.8, 0.6, 2.6, 0.1], [0.5, 2.6, 7.3, 2.6, 0.2], [0.6, 3.7, 0.6, 5.7, 0.1], [0.5, 5.7, 5, 5.7, 0.3],
];

const IN_LIBRARY: PlanArea[] = [
  {
    id: 'long-tables', name: 'Long tables by the west windows', seating: 'tables', window: true, outlets: 'most', at: [-10.35, -1.34],
    pieces: [...row(4, 0.49, -3.35, ['table', -12.05, 2.75, 0, 2.47, 1.4, 6], ['table', -9.58, 2.75, 0, 2.47, 1.4, 6]), ['table', -12.55, 6.1, 0, 2.47, 1.4, 6]],
  },
  {
    id: 'desk-tables', name: 'Tables in front of the Info Desk', seating: 'tables', at: [-4.58, -0.82],
    pieces: [['table', -4.1, -3.1, 90, 2, 1, 4], ['table', -4.9, 0.7, 90, 2.47, 1.4, 6]],
  },
  {
    id: 'north-tables', name: 'Tables by the north windows', seating: 'tables', window: true, at: [-0.21, -10.83],
    pieces: [['table', -4.05, -10.75, 0, 2.47, 1.4, 6], ['table', -1.58, -10.75, 0, 2.47, 1.4, 6], ['table', 2.2, -10.95, 0, 2.2, 1.1, 4], ['table', 5.2, -10.95, 0, 2.2, 1.1, 4]],
  },
  {
    id: 'armchairs', name: 'Leather armchairs by the Info Desk', seating: 'lounge', at: [-4.5, -7.12],
    pieces: [['armchair', -5, -8.35, 0, 0.9, 0.85, 1], ['armchair', -4, -8.35, 0, 0.9, 0.85, 1], ['armchair', -5, -5.9, 180, 0.9, 0.85, 1], ['armchair', -4, -5.9, 180, 0.9, 0.85, 1]],
  },
  {
    id: 'computers', name: 'Computers and Bloomberg terminals', seating: 'carrels', note: 'Seven of the nine have Bloomberg and can be booked', at: [-1.4, 2.1],
    pieces: [['desk', -1.6, 2.1, 90, 6.2, 0.6, 5], ['desk', -1, 2.1, -90, 6.2, 0.6, 4]],
  },
  {
    id: 'cubicles', name: 'Cubicles by the south windows', seating: 'carrels', window: true, draw: 'last', at: [3, 7.66],
    pieces: row(4, 1.2, -0.14, ['desk', 1.2, 8.5, 180, 0.95, 0.65, 1]),
  },
];

const OPEN_TO_ALL: PlanArea[] = [
  {
    id: 'round-tables', name: 'Round tables in the great hall', seating: 'tables', window: true, note: 'A curved bench and two chairs at each. The hall is now called Chrominska Hall.',
    pieces: [[91.3, -47.9], [91.3, -44.7], [91.5, -41.4], [91.4, -38.3], [95, -47.9], [95, -44.7], [95.2, -41.4], [95.1, -38.3]].map(([x, y]) => ['round', x, y, 0, 1.2, 1.2, 5]),
  },
  {
    id: 'white-tables', name: 'White tables for two in the great hall', seating: 'tables',
    pieces: [['table', 97, -44.4, 0, 0.75, 0.75, 2], ...row(3, 0, 1.9, ['table', 97.4, -41.1, 0, 0.75, 0.75, 2], ['table', 98.2, -41.1, 0, 0.75, 0.75, 2])],
  },
  {
    id: 'fireplace-couches', name: 'Couches by the fireplace', seating: 'lounge', window: true,
    pieces: [['sofa', 91.8, -33.8, 180, 4.1, 0.8, 4], ['sofa', 93.4, -34.9, 90, 1.4, 0.8, 1], ['sofa', 91.8, -33, 0, 4.1, 0.8, 4], ['sofa', 90.1, -31.9, -90, 1.4, 0.8, 1]],
  },
  {
    id: 'dining-hall', name: 'Long tables in the dining hall', seating: 'tables', window: true, note: 'Next to the Ivey Eatery. Booked for events now and then.',
    pieces: row(2, 0, 6.4, ...[71.45, 73.55, 75.65, 78.85, 80.95, 83.05].map((x): PlanArea['pieces'][number] => ['table', x, -84.55, 90, 5.4, 0.9, 16])),
  },
  {
    id: 'student-lounge', name: 'Couches in the student lounge', seating: 'lounge', window: true,
    pieces: [
      ['sofa', 108.2, -38.7, 180, 4.4, 0.8, 3], ['sofa', 110, -40, 90, 1.7, 0.8, 1], ['sofa', 108.2, -37.8, 0, 4.4, 0.8, 3], ['armchair', 106.5, -40.2, -90, 0.8, 0.8, 1], ['armchair', 106.5, -36.7, -90, 0.8, 0.8, 1],
      ['sofa', 108.8, -35.3, 180, 3.3, 0.8, 2], ['sofa', 108.8, -34.5, 0, 3.3, 0.8, 2], ['sofa', 110, -33.2, 90, 1.7, 0.8, 1], ['armchair', 106.5, -33, -90, 0.8, 0.8, 1],
      ...[-39.2, -37, -35.9, -34].map((y): PlanArea['pieces'][number] => ['armchair', 104, y, -90, 0.8, 0.8, 1]),
      ...[-39.9, -37.4, -35.4, -33.1].map((y): PlanArea['pieces'][number] => ['armchair', 112.4, y, 90, 0.8, 0.8, 1]),
    ],
  },
  {
    id: 'east-tables', name: 'Tables for two by the east classrooms', seating: 'tables',
    pieces: [-24, -21.1, -9.9, -7.1, 4.1, 6.9].map(y => ['desk', 101.85, y, 90, 1.9, 0.75, 2]),
  },
  {
    id: 'north-window-tables', name: 'Window tables in the north hall', seating: 'tables', window: true, outlets: 'most', note: 'A window bench on one side, a loose bench on the other.',
    pieces: [35.35, 37.75, 41, 43.3].map(x => ['table', x, -48.95, 0, 2, 0.9, 4]),
  },
  {
    id: 'south-window-tables', name: 'Window tables in the south hall', seating: 'tables', window: true, outlets: 'most', note: 'A window bench on one side, a loose bench on the other.',
    pieces: [52.75, 55.1, 58.35, 60.7].map(x => ['table', x, -14.4, 0, 2, 0.9, 4]),
  },
  {
    id: 'north-couches', name: 'Couches in the north hall', seating: 'lounge', window: true,
    pieces: [['sofa', 69.5, -49.5, 0, 2.8, 0.8, 3], ['sofa', 70.9, -48.2, 90, 1.9, 0.8, 2], ['sofa', 71.75, -48.8, -90, 1.9, 0.8, 2], ['sofa', 73, -47.6, 180, 2.8, 0.8, 3]],
  },
  {
    id: 'south-couches', name: 'Couches in the south hall', seating: 'lounge', window: true,
    pieces: [
      ['sofa', 71.7, -17.3, 0, 2.8, 0.8, 3], ['sofa', 73, -15.9, 90, 1.9, 0.8, 2], ['sofa', 73.85, -16.6, -90, 1.9, 0.8, 2], ['sofa', 74.9, -14.4, 180, 2.8, 0.8, 3],
      ['armchair', 69, -17.3, -90, 0.8, 0.8, 1], ['armchair', 69, -14.4, -90, 0.8, 0.8, 1],
    ],
  },
  {
    id: 'west-armchairs', name: 'Armchairs near the library', seating: 'lounge', window: true,
    pieces: row(2, 0, 3.8, ['armchair', 22.3, -21.5, 90, 0.8, 0.8, 1], ['armchair', 21, -20.4, -90, 0.8, 0.8, 1], ['armchair', 22.3, -19.3, 90, 0.8, 0.8, 1]),
  },
];

const BREAKOUT_NOTE = 'How many seats each has is our guess. More of them are at the front of each classroom.';
/** The glass rooms round the courtyard, each drawn with a table for six. */
const BREAKOUT_ROOMS: PlanArea[] = [
  {
    id: 'north-breakouts', name: 'Breakout rooms in the north hall', seating: 'tables', window: true, note: BREAKOUT_NOTE,
    room: [[47.3, -49.5], [64.2, -49.5], [64.2, -45], [47.3, -45]],
    pieces: [['table', 49.8, -47.2, 0, 2.4, 1.2, 6], ['table', 54.7, -47.2, 0, 2.4, 1.2, 6], ['table', 61.7, -47.2, 0, 2.4, 1.2, 6]],
  },
  {
    id: 'west-breakouts', name: 'Breakout rooms in the west hall', seating: 'tables', window: true, note: BREAKOUT_NOTE,
    room: [[21.4, -46.6], [26, -46.6], [26, -30.4], [21.4, -30.4]],
    pieces: [['table', 23.7, -44.2, 90, 2.4, 1.2, 6], ['table', 23.7, -39.5, 90, 2.4, 1.2, 6], ['table', 23.7, -32.7, 90, 2.4, 1.2, 6]],
  },
  {
    id: 'south-breakouts', name: 'Breakout rooms in the south hall', seating: 'tables', window: true, note: BREAKOUT_NOTE,
    room: [[32.8, -17.8], [49.5, -17.8], [49.5, -13.2], [32.8, -13.2]],
    pieces: [['table', 35.1, -15.5, 0, 2.4, 1.2, 6], ['table', 39.8, -15.5, 0, 2.4, 1.2, 6], ['table', 46.8, -15.5, 0, 2.4, 1.2, 6]],
  },
];

// Outside the library, the rooms and furniture are from the architects' plan of 2013 and the white tables from Ivey's photos. In the library, the tables,
// armchairs and computers were placed from the Libraries' photos. Guessed: how many fit on each couch and in each breakout room, that the elevators are by the auditorium, where the cubicles are, and the two library tables nearest its door.
const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'furniture',
  outline: [
    [-23.9, -69.3], [76.7, -69.3], [76.7, -73.1], [70, -73.1], [69, -75.3], [62.4, -89.6], [63.1, -90.8], [80, -89.5], [88.4, -89.4], [88.4, -63.4], [90.6, -63.4], [90.6, -69], [97.3, -69], [97.3, -67],
    [125, -67], [125, -65.5], [135, -65.5], [133.7, -45.8], [130.5, -43.2], [114.9, -43.2], [114.9, 13], [101, 13], [101, 16], [95.9, 16], [95.9, 6], [77.2, 6], [77.2, 8.2], [63.2, 8.2], [63.2, 6],
    [49.2, 6], [49.2, 8.2], [35.1, 8.2], [35.1, 6], [20.7, 6], [20.7, 4.3], [16.7, 4.3], [16.7, 6.1], [6.9, 6.1], [6.9, 8.1], [6.3, 8.65], [-14.7, 11.15], [-15.9, 10.6], [-16.4, 9.4], [-16.3, 8.4],
    [-13.4, -11.1], [-12.9, -12], [-12.1, -12.3], [10.1, -12.3], [10.1, -15.7], [0, -15.7], [0, -30.4], [3.3, -30.4], [3.3, -49.1], [-7, -49.1], [-8.3, -41.5], [-20.7, -41.5], [-20.7, -50.5], [-14.4, -50.5],
    [-14.4, -57.6], [-23.9, -57.6],
  ],
  walls: [
    ...LIBRARY_WALLS,
    // Between the classrooms: north, west, south, east.
    ...[-13.2, -0.5, 14.7, 17.9, 31.6, 45.5, 59.4, 73.5].map((x): Wall => [x, -69.3, x, x < -13 ? -57.6 : -55.6, 0.4]),
    [3.3, -44.4, 15.2, -44.4, 0.5], [0, -30.4, 15.2, -30.4, 0.5], [3.5, -16, 14, -16, 0.5], ...[20.6, 35.1, 49.2, 63.2, 77.2, 91.2].map((x): Wall => [x, -7.3, x, 5.9, 0.4]),
    [102, -30.3, 113.5, -30.3, 0.7], [102, -15.4, 114.8, -15.4, 0.4], [102, -1.4, 114.8, -1.4, 0.4], [102.5, -27.4, 102.5, -17.4, 0.4], [102.5, -13.4, 102.5, -3.4, 0.4], [102.5, 0.6, 102.5, 10.5, 0.4],
    // The breakout rooms at the front of the classrooms, and those along the courtyard.
    ...breakouts(2, -12, -57.6, -2.2, -54.5), ...breakouts(2, 2.2, -55.8, 12.4, -52.4), ...breakouts(2, 19.3, -57.6, 29.4, -54.5), ...breakouts(2, 32.9, -55.8, 43.3, -52.4),
    ...breakouts(2, 47.3, -57.6, 57.5, -54.5), ...breakouts(2, 61, -55.8, 71.4, -52.4), ...breakouts(2, 15.2, -42.5, 18.9, -32.5), ...breakouts(2, 13.3, -28.6, 16.9, -18.6),
    ...breakouts(2, 22.4, -10.7, 32.9, -7.3), ...breakouts(2, 36.4, -8.7, 46.9, -5.2), ...breakouts(2, 50.5, -10.7, 61, -7.3), ...breakouts(2, 64.4, -8.7, 75, -5.2), ...breakouts(2, 78.6, -10.7, 89, -7.3),
    ...breakouts(2, 47.3, -49.5, 57.2, -45), ...breakouts(1, 59.2, -49.5, 64.2, -45), ...breakouts(2, 21.4, -46.6, 26, -37.2), ...breakouts(1, 21.4, -35, 26, -30.4),
    ...breakouts(2, 32.8, -17.8, 42.2, -13.2), ...breakouts(1, 44.1, -17.8, 49.5, -13.2),
    // The great hall's columns, the auditorium, the student lounge, the servery and the piers of the dining hall.
    [91, -52.9, 91.8, -52.9, 0.8], [97.8, -42.8, 98.6, -42.8, 0.8], [102.5, -61, 102.5, -48.7, 0.4], [102.3, -42.8, 113.5, -42.8, 0.5], [102.5, -36.4, 103.2, -36.4, 0.6],
    [91.2, -69, 91.2, -62.8, 1], [97, -66, 97, -59.6, 0.6], [85.6, -69.2, 85.6, -63, 0.7], [85.6, -60.5, 85.6, -56.4, 0.7], [85.2, -85.1, 85.2, -77.2, 0.7],
    [62.8, -86.9, 64.6, -86.9, 0.7], [64.4, -83.2, 66, -83.2, 0.7], [66, -79.6, 67.7, -79.6, 0.7], [67.8, -76, 69.2, -76, 0.7],
    [-20.7, -50.1, -11.4, -50.1, 0.5],
  ],
  blocks: [
    {
      kind: 'void',
      ring: [
        [22, -49.6], [31.1, -49.6], [31.1, -47.4], [46.6, -47.4], [46.6, -44.7], [57.5, -44.7], [57.5, -49.2], [59, -49.2], [59, -44.7], [64.4, -44.7], [64.4, -47.8], [65.7, -47.8], [65.7, -46], [76.3, -46],
        [76.3, -49.4], [78, -49.4], [78, -46.8], [82.6, -46.8], [82.6, -49.4], [88, -49.4], [88, -28.8], [84.4, -28.8], [84.4, -22.9], [85.2, -22.9], [85.2, -18.2], [77.2, -18.2], [77.2, -19.2], [67.3, -19.2],
        [67.3, -14], [63.3, -14], [63.3, -16], [49.8, -16], [49.8, -18], [43.9, -18], [43.9, -13.5], [42.4, -13.5], [42.4, -18], [32.6, -18], [32.6, -14.4], [23.8, -14.4], [23.8, -30.2], [26.2, -30.2],
        [26.2, -35.3], [21.9, -35.3], [21.9, -36.9], [26.2, -36.9], [26.2, -46.8], [22, -46.8],
      ],
      label: 'Courtyard',
    },
    { kind: 'desk', ring: [[-2.5, -8.8], [3.1, -8.8], [3.1, -7], [-1, -7], [-1, -2.1], [-2.5, -2.1]], label: 'Info Desk' },
    { kind: 'stairs', ring: [[-6, 3.9], [-4.6, 4.5], [-4, 5.9], [-4.6, 7.3], [-6, 7.9], [-7.4, 7.3], [-8, 5.9], [-7.4, 4.5]], label: 'Stairs up' },
    { kind: 'lift', ring: [[10, -6.2], [14, -6.2], [14, -3.6], [10, -3.6]], label: 'Elevator' },
    { kind: 'room', ring: [[0.6, -5.7], [4.9, -5.7], [4.9, -7.8], [7.3, -7.8], [7.3, -0.4], [4.9, -0.4], [4.9, 5.7], [0.6, 5.7]], label: 'Staff offices' },
    { kind: 'solid', ring: [[4.9, -0.4], [7.3, -0.4], [7.3, 2.6], [4.9, 2.6]] },
    { kind: 'solid', ring: [[6.3, 3.8], [7.4, 3.8], [7.4, 5.9], [6.3, 5.9]] },
    { kind: 'solid', ring: [[10, -8.2], [14.8, -8.2], [14.8, -6.4], [10, -6.4]] },

    { kind: 'cafe', ring: [[77.3, -55.8], [86.2, -55.8], [86.2, -52.8], [77.3, -52.8]], label: 'Starbucks' },
    { kind: 'cafe', ring: [[77.6, -69.2], [81.8, -69.2], [81.8, -61], [83.5, -58.6], [85.2, -58.6], [85.2, -56.2], [77.6, -56.2]], label: 'Ivey Eatery' },
    { kind: 'desk', ring: [[96.1, -59], [97.4, -59], [97.4, -52.7], [96.1, -52.7]], label: 'Reception' },
    { kind: 'stairs', ring: [[93.8, -31.4], [98.5, -31.4], [98.5, -23.1], [89, -23.1], [89, -28], [93.8, -28]], label: 'Grand stairs' },
    { kind: 'solid', ring: [[88.7, -29.9], [93.6, -29.9], [93.6, -28.1], [88.7, -28.1]], label: 'Fireplace' },
    { kind: 'lift', ring: [[102.5, -48.5], [104.9, -48.5], [104.9, -43.4], [102.5, -43.4]], label: 'Elevators' },
    { kind: 'washrooms', ring: [[85.5, -22.8], [98.4, -22.8], [98.4, -13.2], [85.5, -13.2]], label: 'Washrooms' },
    { kind: 'washrooms', ring: [[4, -49.9], [17.7, -49.9], [17.7, -44.7], [3.6, -44.7]], label: 'Washrooms' },
    { kind: 'stairs', ring: [[86, -85], [87.9, -85], [87.9, -77.4], [86, -77.4]], label: 'Stairs' },
    { kind: 'stairs', ring: [[97.4, -65.7], [99.9, -65.7], [99.9, -60], [97.4, -60]] },
    { kind: 'stairs', ring: [[91.5, -6.3], [93.9, -6.3], [93.9, 5.8], [91.5, 5.8]] },
    { kind: 'stairs', ring: [[14.9, -66.8], [17.7, -66.8], [17.7, -57.6], [14.9, -57.6]] },
    { kind: 'room', ring: [[102.7, -66.8], [124.8, -66.8], [124.8, -65.3], [134.8, -65.3], [133.5, -45.9], [130.4, -43.4], [105.1, -43.4], [105.1, -48.7], [102.7, -48.7]], label: 'BMO Auditorium' },
    {
      kind: 'room',
      ring: [[-23.7, -69.1], [14.5, -69.1], [14.5, -55.6], [12.4, -55.6], [12.4, -52.4], [2.2, -52.4], [2.2, -55.6], [-2.2, -55.6], [-2.2, -54.5], [-12, -54.5], [-12, -57.6], [-23.7, -57.6]],
      label: 'Classrooms',
    },
    {
      kind: 'room',
      ring: [
        [18.1, -69.1], [73.3, -69.1], [73.3, -55.6], [71.4, -55.6], [71.4, -52.4], [61, -52.4], [61, -55.6], [57.5, -55.6], [57.5, -54.5], [47.3, -54.5], [47.3, -55.6], [43.3, -55.6], [43.3, -52.4], [32.9, -52.4],
        [32.9, -55.6], [29.4, -55.6], [29.4, -54.5], [19.3, -54.5], [19.3, -57.6], [18.1, -57.6],
      ],
      label: 'Classrooms',
    },
    {
      kind: 'room',
      ring: [[3.5, -44.2], [15.2, -44.2], [15.2, -42.5], [18.9, -42.5], [18.9, -32.5], [15.2, -32.5], [15.2, -30.4], [13.3, -28.6], [16.9, -28.6], [16.9, -18.6], [14, -18.6], [14, -16], [0.2, -16], [0.2, -30.2], [3.5, -30.2]],
      label: 'Classrooms',
    },
    {
      kind: 'room',
      ring: [
        [20.8, -7.3], [22.4, -7.3], [22.4, -10.7], [32.9, -10.7], [32.9, -7.3], [36.4, -7.3], [36.4, -8.7], [46.9, -8.7], [46.9, -7.3], [50.5, -7.3], [50.5, -10.7], [61, -10.7], [61, -7.3], [64.4, -7.3], [64.4, -8.7],
        [75, -8.7], [75, -7.3], [78.6, -7.3], [78.6, -10.7], [89, -10.7], [89, -7.3], [91, -7.3], [91, 5.8], [77, 5.8], [77, 8], [63.4, 8], [63.4, 5.8], [49, 5.8], [49, 8],
        [35.3, 8], [35.3, 5.8], [20.8, 5.8],
      ],
      label: 'Classrooms',
    },
    { kind: 'room', ring: [[102.7, -29.9], [114.7, -29.9], [114.7, 12.8], [102.7, 12.8]], label: 'Classrooms' },
    { kind: 'room', ring: [[77.4, -18], [85.2, -18], [85.2, -13.4], [77.4, -13.4]] },
    { kind: 'room', ring: [[-20.4, -49.8], [-8.6, -49.8], [-9.8, -41.7], [-20.4, -41.7]], label: 'MBA Lounge' },
    { kind: 'solid', ring: [[73.7, -69.1], [76.5, -69.1], [76.5, -55.9], [73.7, -55.9]] },
    { kind: 'solid', ring: [[77.6, -73.6], [81.4, -73.6], [81.4, -69.4], [77.6, -69.4]] },
    { kind: 'solid', ring: [[97.7, -59.4], [100.1, -59.4], [100.1, -52.4], [97.7, -52.4]] },
    { kind: 'solid', ring: [[94.1, -8.8], [98.4, -8.8], [98.4, 4.5], [95.7, 4.5], [95.7, 5.8], [94.1, 5.8]] },
    { kind: 'solid', ring: [[18.7, -7.2], [20.4, -7.2], [20.4, 4.2], [18.7, 4.2]] },
    { kind: 'solid', ring: [[14.9, -6.2], [16.6, -6.2], [16.6, 6], [7.6, 6], [7.6, -3.4], [14.9, -3.4]] },
  ],
  areas: [
    ...IN_LIBRARY.map(a => ({ ...a, room: LIBRARY })),
    ...OPEN_TO_ALL.map(a => ({ ...a, spot: a.id === 'dining-hall' ? 'ivey-dining-hall' : 'ivey-hall' })),
    ...BREAKOUT_ROOMS.map(a => ({ ...a, spot: 'ivey-breakouts' })),
  ],
  rooms: [],
  marks: [
    { at: [94.2, -67.5], label: 'Main entrance' }, { at: [98.4, 14.5], label: 'South entrance' }, { at: [-13.4, -52.6], label: 'West entrance' }, { at: [12.2, -14], label: 'South-west entrance' },
    { at: [13.4, -9.4], label: 'Library entrance' },
  ],
  sources: [
    { name: "The architects' plan of the ground floor, on ArchDaily", url: 'https://www.archdaily.com/772124/richard-ivey-building-hariri-pontarini-architects' },
    { name: 'Photos by the architects, Hariri Pontarini', url: 'https://www.hariripontarini.com/projects/richard-ivey-building-richard-ivey-school-of-business' },
    { name: "Photos on Ivey's page about the building", url: 'https://www.ivey.uwo.ca/about/campuses/richard-ivey-building/' },
    { name: "Starbucks and the Ivey Eatery on Hospitality Services' site", url: 'https://food.uwo.ca/starbucks-ivey' },
    ...LIBRARY_SOURCES,
  ],
};

// Walls, study rooms and shelves are from the plan, the desks and armchairs from the Libraries' photos: tables 19 to 26 stand in
// four rows of two, with a lit divider down the middle.
const MEZZANINE: FloorPlan = {
  floor: 'Mezzanine',
  basis: 'plan',
  outline: [
    [-11.6, -12.5], [14.2, -12.5], [14.2, -4], [17.1, -4], [17.1, 7.6], [16.3, 8.4], [0, 10.6], [-15.4, 13.5], [-18.1, 10.1], [-16, 0], [-14, -10.3], [-13.1, -11.8],
  ],
  walls: [
    [13.75, -12.3, 13.75, -8.1, 0.8], [9.6, -8.45, 14.2, -8.45, 0.7], [9.6, -6.5, 14.2, -6.5, 0.4],
    [2.3, -6.45, 6.2, -6.45, 0.4], [6.2, -6.5, 8.3, -6.5, 0.25], [2.4, -5.2, 2.4, -0.5, 0.1], [2.3, -0.5, 7.4, -0.5, 0.4], [2.4, -0.5, 2.4, 4.1, 0.1],
    [2.3, 5.35, 10.7, 5.35, 0.3], [6.2, -6.5, 6.2, 5.4, 0.3], [7.55, -6.5, 7.55, 5.4, 0.35], [7.6, -3.75, 14.2, -3.75, 0.5], [10.7, -3.6, 10.7, 5.4, 0.2],
  ],
  blocks: [
    {
      kind: 'void',
      ring: [
        [-12, -9.5], [-11.2, -10.3], [7.4, -10.3], [7.4, -8.3], [-5.5, -8.3], [-5.5, 3.6], [-6.9, 4.1], [-7.45, 5.55], [-6.9, 7], [-5.4, 7.55], [-4, 7], [-3.5, 6.1], [-3, 5.55],
        [1, 5.55], [1, 8.05], [-13.8, 9.9], [-14.7, 9],
      ],
      label: 'Open to the main floor',
    },
    { kind: 'stairs', ring: [[-5.5, 3.6], [-6.9, 4.1], [-7.45, 5.55], [-6.9, 7], [-5.4, 7.55], [-4, 7], [-3.5, 6.1], [-5.4, 5.55]], label: 'Stairs down' },
    { kind: 'lift', ring: [[10, -6.4], [14.2, -6.4], [14.2, -3.8], [10, -3.8]], label: 'Elevator' },
    { kind: 'stairs', ring: [[10.1, -8.1], [14.2, -8.1], [14.2, -6.7], [10.1, -6.7]] },
    { kind: 'solid', ring: [[6.2, -6.4], [7.5, -6.4], [7.5, 5.4], [6.2, 5.4]] },
    { kind: 'solid', ring: [[7.6, -3.6], [10.7, -3.6], [10.7, 5.4], [7.6, 5.4]] },
    { kind: 'shelves', ring: [[-11.4, -12], [13.2, -12], [13.2, -11.6], [-11.4, -11.6]], turn: 0 },
    { kind: 'shelves', ring: [[-13.5, -9.8], [-13.1, -9.7], [-16.95, 9.1], [-17.35, 9]], turn: 101 },
    { kind: 'shelves', ring: [[-14.5, 12.5], [0, 9.7], [10.7, 8.1], [10.7, 8.5], [0, 10.1], [-14.5, 12.9]], turn: -10 },
    { kind: 'shelves', ring: [[16.25, -3], [16.6, -3], [16.6, 7.4], [16.25, 7.4]], turn: 90 },
  ],
  areas: [
    {
      id: 'lit-desks', name: 'Lit desks over the main floor', seating: 'carrels', outlets: 'most',
      pieces: row(4, 0, 3.15, ['desk', -3.1, -6.95, 180, 2.6, 0.65, 3], ['desk', -3.1, -6.3, 0, 2.6, 0.65, 3], ['desk', -0.5, -6.95, 180, 2.6, 0.65, 3], ['desk', -0.5, -6.3, 0, 2.6, 0.65, 3]),
    },
    {
      id: 'buds-table', name: "Big table in Bud's Corner", seating: 'tables', window: true, at: [13.7, 3.6],
      pieces: [['table', 13.7, 2, 0, 3.2, 1.3, 8], ['chair', 11.7, 2, 0, 0.6, 0.6, 1], ['chair', 15.7, 2, 0, 0.6, 0.6, 1]],
    },
    {
      id: 'buds-armchairs', name: "Armchairs in Bud's Corner", seating: 'lounge', window: true, at: [13.7, -1.5],
      pieces: [
        ...row(2, 1.1, 0, ['armchair', 12.6, -2.8, 0, 0.85, 0.85, 1]), ['armchair', 11.5, -1.5, -90, 0.85, 0.85, 1], ['armchair', 15.7, -1.5, 90, 0.85, 0.85, 1],
        ...row(2, 0, 1.05, ['armchair', 11.6, 5.7, -90, 0.85, 0.85, 1]), ['armchair', 15.7, 5.6, 90, 0.85, 0.85, 1],
      ],
    },
  ],
  rooms: [
    { eid: 9332, ring: [[2.4, -6.3], [6.1, -6.3], [6.1, -0.6], [2.4, -0.6]] },
    { eid: 9331, ring: [[2.4, -0.4], [6.1, -0.4], [6.1, 5.3], [2.4, 5.3]] },
  ],
  sources: LIBRARY_SOURCES,
};

export const IVEY: BuildingPlans = {
  buildingId: 'ivey',
  frame: { x: -237.89, z: 425.03, turn: -21.6 },
  floors: [MAIN, MEZZANINE],
};
