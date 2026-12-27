import type { BuildingPlans, FloorPlan, Piece } from '@/lib/floors/types';

/** Tables for four at every pair of these places. */
const tables = (xs: number[], ys: number[]): Piece[] => ys.flatMap(y => xs.map((x): Piece => ['table', x, y, 0, 1.8, 1, 4]));

/** Four armchairs round a small table. */
const group = (x: number, y: number): Piece[] => [
  ['armchair', x - 1.05, y, -90, 0.8, 0.8, 1], ['armchair', x + 1.05, y, 90, 0.8, 0.8, 1], ['armchair', x, y - 1.05, 0, 0.8, 0.8, 1], ['armchair', x, y + 1.05, 180, 0.8, 0.8, 1],
];

// Only the outer walls are known; this is the north end of them. No plan, photo or seat count of the common spaces is published: where
// they are in the building, their size and all the furniture are guesses.
const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'sketch',
  outline: [[1.5, -16.2], [20.7, -16.8], [45.1, -15.6], [45.2, 3.85], [1.6, 3.6]],
  walls: [],
  blocks: [{ kind: 'solid', ring: [[1.5, -16.2], [10, -16.4], [10, -1], [38, -1], [38, -15.95], [45.1, -15.6], [45.2, 3.85], [1.6, 3.6]] }],
  areas: [
    { id: 'tables', name: 'Tables', seating: 'tables', pieces: tables([13, 17.2, 21.4, 25.6], [-13.4, -8.8, -4.2]) },
    { id: 'armchairs', name: 'Armchairs', seating: 'lounge', pieces: [-13.9, -10.3, -6.7, -3.1].flatMap(y => [30.6, 34.8].flatMap(x => group(x, y))) },
  ],
  rooms: [],
  sources: [
    { name: "Western Libraries on the closing of the Beryl Ivey Library, 2024", url: 'https://www.lib.uwo.ca/news/2024/brescia_library_integration_faq.html' },
    { name: 'Western News on Western International College, 2025', url: 'https://news.westernu.ca/2025/10/western-international-college-2/' },
  ],
};

export const BRESCIA: BuildingPlans = { buildingId: 'brescia', frame: { x: -630.4, z: 473.4, turn: -20.3 }, floors: [MAIN] };
