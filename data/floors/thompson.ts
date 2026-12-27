import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan, Piece } from '@/lib/floors/types';

/** Tables for four at every pair of these places. */
const tables = (xs: number[], ys: number[]): Piece[] => ys.flatMap(y => xs.map((x): Piece => ['table', x, y, 0, 1.8, 1, 4]));

// Only the outer walls are known; this is the middle of the long building. A student writes of halls full of tables, windows along almost
// every wall and a food court. Where they are, their size and how everything stands are guesses.
const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'sketch',
  outline: [[-14.5, -28.15], [12.3, -28.15], [12.3, 15.25], [-14.5, 15.25]],
  walls: [],
  blocks: [
    { kind: 'solid', ring: [[-14.5, -28.15], [7.6, -28.15], [7.6, -15], [-14.5, -15]] },
    { kind: 'solid', ring: [[-14.5, 2], [7.6, 2], [7.6, 15.25], [-14.5, 15.25]] },
    { kind: 'cafe', ring: [[-14.2, -12.4], [-11.4, -12.4], [-11.4, -0.6], [-14.2, -0.6]], label: 'Food court' },
  ],
  areas: [
    { id: 'atrium', name: 'Tables in the atrium', seating: 'tables', pieces: tables([-7.8, -4, -0.2, 3.6, 7.4], [-11.6, -6.5, -1.4]) },
    {
      id: 'halls', name: 'Tables in the halls', seating: 'tables', window: true, at: [10, -21],
      pieces: [...row(5, 0, 2.5, ['table', 10.7, -26.6, 90, 1.4, 0.8, 4]), ...row(5, 0, 2.5, ['table', 10.7, 3.7, 90, 1.4, 0.8, 4])],
    },
  ],
  rooms: [],
  sources: [
    { name: "Ivey students' guide to study spots, 2023", url: 'https://www.ivey.uwo.ca/hba/blog/2023/11/saving-weldon-western-s-lesser-known-study-spots/' },
  ],
};

export const THOMPSON: BuildingPlans = { buildingId: 'thompson', frame: { x: 15, z: 395.1, turn: -3.9 }, floors: [MAIN] };
