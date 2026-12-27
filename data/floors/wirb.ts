import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan, Piece } from '@/lib/floors/types';

/** Four armchairs round a small table. */
const group = (x: number, y: number): Piece[] => [
  ['round', x, y, 0, 0.7, 0.7, 0], ['armchair', x - 1.05, y, -90, 0.8, 0.8, 1], ['armchair', x + 1.05, y, 90, 0.8, 0.8, 1], ['armchair', x, y - 1.05, 0, 0.8, 0.8, 1],
  ['armchair', x, y + 1.05, 180, 0.8, 0.8, 1],
];

// Only the outer walls are known. The architects' pictures show glass walls round the ground floor of the low wing, so the seats are drawn there.
// That is a guess, and so are the size of the space and all furniture: no plan, photo or seat count of this floor is published.
const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'sketch',
  outline: [[-12.15, -21], [26.4, -21], [26.4, -12.9], [35.5, -12.9], [35.5, -3.7], [4, -3.6], [3.95, 5.7], [-19.2, 5.7], [-19.5, -3.9]],
  walls: [],
  blocks: [
    { kind: 'solid', ring: [[-11.9, -20.7], [26.1, -20.7], [26.1, -12.9], [-1.5, -12.9], [-1.5, -3.4], [3.65, -3.4], [3.65, 5.4], [-18.9, 5.4], [-19.2, -3.9]] },
  ],
  areas: [
    { id: 'tables', name: 'Tables on the main floor', seating: 'tables', pieces: row(9, 3.6, 0, ['table', 3.8, -5.4, 0, 1.8, 0.9, 4]) },
    { id: 'armchairs', name: 'Armchairs on the main floor', seating: 'lounge', pieces: [7, 11.6, 16.2, 20.8, 25.4, 30].flatMap(x => group(x, -10.4)) },
  ],
  rooms: [],
  sources: [
    { name: "The Brain and Mind Institute's page on the building, with the architects' pictures", url: 'https://www.uwo.ca/bmi/about/wirb.html' },
    { name: 'Western News on its opening, 2018', url: 'https://news.westernu.ca/2018/04/opening-doors-coming-together/' },
  ],
};

export const WIRB: BuildingPlans = { buildingId: 'wirb', frame: { x: 367.3, z: -432.5, turn: 42 }, floors: [MAIN] };
