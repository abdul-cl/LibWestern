import type { BuildingPlans, FloorPlan, Piece } from '@/lib/floors/types';

/** Tables for four at every pair of these places. */
const tables = (xs: number[], ys: number[]): Piece[] => ys.flatMap(y => xs.map((x): Piece => ['table', x, y, 0, 1.8, 1, 4]));

/** Four armchairs round a small table. */
const group = (x: number, y: number): Piece[] => [
  ['armchair', x - 1.05, y, -90, 0.8, 0.8, 1], ['armchair', x + 1.05, y, 90, 0.8, 0.8, 1], ['armchair', x, y - 1.05, 0, 0.8, 0.8, 1], ['armchair', x, y + 1.05, 180, 0.8, 0.8, 1],
];

// Only the outer walls are known; this is the south-east corner of the building. The kinds of seats are those of its one lounge described
// in public, by DaVinci's Cafe a floor below. Where the lounge on this floor is, its size and how everything stands are guesses.
const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'sketch',
  outline: [[3, 24.5], [31.1, 24.5], [31.25, 42.7], [27, 42.7], [27.05, 44.95], [3, 44.95]],
  walls: [],
  blocks: [{ kind: 'solid', ring: [[3, 24.5], [31.1, 24.5], [31.15, 29.5], [8, 29.5], [8, 44.95], [3, 44.95]] }],
  areas: [
    { id: 'tables', name: 'Tables', seating: 'tables', pieces: [...tables([10.4, 14.2, 18, 21.8], [32, 35.6]), ['table', 12, 41, 0, 3.4, 1.2, 8], ['table', 18, 41, 0, 3.4, 1.2, 8]] },
    { id: 'lounge', name: 'Lounge', seating: 'lounge', pieces: [...[32, 36.2].flatMap(y => [25.8, 29.4].flatMap(x => group(x, y))), ['sofa', 22.9, 44.2, 180, 2.1, 0.85, 3], ['sofa', 25.6, 44.2, 180, 2.1, 0.85, 3]] },
  ],
  rooms: [],
  sources: [
    { name: "Western Engineering's newsletter on the Leonardo da Vinci Room, 2005", url: 'https://www.eng.uwo.ca/news/newsletter/nov05/daVinci.htm' },
  ],
};

export const SPENCER: BuildingPlans = { buildingId: 'spencer', frame: { x: -39.4, z: 288.4, turn: -4.1 }, floors: [MAIN] };
