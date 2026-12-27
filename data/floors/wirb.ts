import type { BuildingPlans, FloorPlan, Piece } from '@/lib/floors/types';

/** Tables for four at every pair of these places. */
const tables = (xs: number[], ys: number[]): Piece[] => ys.flatMap(y => xs.map((x): Piece => ['table', x, y, 0, 1.8, 1, 4]));

/** Four armchairs round a small table. */
const group = (x: number, y: number): Piece[] => [
  ['armchair', x - 1.05, y, -90, 0.8, 0.8, 1], ['armchair', x + 1.05, y, 90, 0.8, 0.8, 1], ['armchair', x, y - 1.05, 0, 0.8, 0.8, 1], ['armchair', x, y + 1.05, 180, 0.8, 0.8, 1],
];

// Only the outer walls are known; this is the corner where the building's two wings meet. This floor has classrooms and places to study,
// but no plan, photo or seat count of them is published: where they are, their size and all furniture are guesses.
const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'sketch',
  outline: [[-19.5, -3.9], [-12.15, -21], [10, -21], [10, -3.6], [4, -3.6], [3.95, 5.7], [-19.2, 5.7]],
  walls: [],
  blocks: [
    { kind: 'solid', ring: [[4, -21], [10, -21], [10, -3.6], [4, -3.6]] },
    { kind: 'solid', ring: [[-19.4, -1], [4, -1], [3.95, 5.7], [-19.2, 5.7]] },
  ],
  areas: [
    { id: 'tables', name: 'Tables in the atrium', seating: 'tables', pieces: tables([-8.6, -4.5, -0.4], [-18.3, -14.4, -10.5]) },
    { id: 'armchairs', name: 'Armchairs in the atrium', seating: 'lounge', pieces: [...[-16.4, -12.2, -8, -3.8, 0.4].flatMap(x => group(x, -4)), ...group(-13.9, -9.6)] },
  ],
  rooms: [],
  sources: [
    { name: "The Brain and Mind Institute's page on the building", url: 'https://www.uwo.ca/bmi/about/wirb.html' },
    { name: 'Western News on its opening, 2018', url: 'https://news.westernu.ca/2018/04/opening-doors-coming-together/' },
  ],
};

export const WIRB: BuildingPlans = { buildingId: 'wirb', frame: { x: 367.3, z: -432.5, turn: 42 }, floors: [MAIN] };
