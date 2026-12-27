import type { BuildingPlans, FloorPlan, Piece } from '@/lib/floors/types';

/** Tables for four at every pair of these places. */
const tables = (xs: number[], ys: number[]): Piece[] => ys.flatMap(y => xs.map((x): Piece => ['table', x, y, 0, 1.8, 1, 4]));

/** Four armchairs round a small table. */
const group = (x: number, y: number): Piece[] => [
  ['armchair', x - 1.05, y, -90, 0.8, 0.8, 1], ['armchair', x + 1.05, y, 90, 0.8, 0.8, 1], ['armchair', x, y - 1.05, 0, 0.8, 0.8, 1], ['armchair', x, y + 1.05, 180, 0.8, 0.8, 1],
];

// Only the outer walls are known; this is the south end of the building. The project page names one large open space with a lounge
// round Lucy's. Where in the building that is, its size and how everything stands in it are guesses.
const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'sketch',
  outline: [[-11.75, 15], [38, 15], [38, 25.4], [37.8, 30.95], [-11.65, 30.95]],
  walls: [],
  blocks: [
    { kind: 'solid', ring: [[-11.75, 15], [0, 15], [0, 30.95], [-11.65, 30.95]] },
    { kind: 'solid', ring: [[28, 15], [38, 15], [38, 25.4], [37.8, 30.95], [28, 30.95]] },
    { kind: 'cafe', ring: [[0.3, 15.3], [9.5, 15.3], [9.5, 18], [0.3, 18]], label: "Lucy's" },
  ],
  areas: [
    { id: 'tables', name: "Tables near Lucy's", seating: 'tables', outlets: 'most', pieces: tables([2.4, 6.2, 10, 13.8, 17.6], [21.4, 25, 28.6]) },
    {
      id: 'lounge', name: 'Lounge', seating: 'lounge', outlets: 'most',
      pieces: [...[17.6, 21.6, 25.6].flatMap(y => [22.4, 26.1].flatMap(x => group(x, y))), ['sofa', 22.4, 29.7, 180, 2.1, 0.85, 3], ['sofa', 26.1, 29.7, 180, 2.1, 0.85, 3]],
    },
  ],
  rooms: [],
  sources: [
    { name: "Facilities Management's page on the renovation of 2021", url: 'https://www.uwo.ca/fm/projects/capital_projects/somerville_renovation.html' },
    { name: "Western's Thrive blog, 2023", url: 'https://www.uwo.ca/se/thrive/blog/2023/my-top-5-study-spots-on-campus.html' },
  ],
};

export const SOMERVILLE: BuildingPlans = { buildingId: 'somerville', frame: { x: 112.5, z: 18.6, turn: 9.9 }, floors: [MAIN] };
