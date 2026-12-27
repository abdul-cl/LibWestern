import type { BuildingPlans, FloorPlan, Piece } from '@/lib/floors/types';

const table = (x: number, y: number, turn = 0): Piece => ['table', x, y, turn, 1.3, 0.8, 4];
const round = (x: number, y: number): Piece => ['round', x, y, 0, 1, 1, 4];

// The planters, columns, stairs and elevator were placed by measuring angles in the virtual tour's panorama, to about a metre.
// Guessed: where the tables stand (they get moved for events) and everything behind the doors.
const GROUND: FloorPlan = {
  floor: 'Ground',
  basis: 'sketch',
  outline: [
    [-29.5, 2], [-14.45, 2.1], [-14.4, 22], [4.2, 21.9], [7.9, 17.9], [7.9, 13.85], [29, 13.5], [31.2, 10.9], [30.8, -1.3], [28.4, -4.05], [17.8, -4.1], [14.6, -6.9], [14.4, -18], [12.1, -20.7], [-1.3, -20.7],
    [-4.3, -17.7], [-4.4, -10.5], [-7.7, -10.5], [-7.7, -14.2], [-10, -14.2], [-10, -18.3], [-22.4, -18.3], [-22.4, -16.2], [-29.4, -16.2],
  ],
  walls: [
    // The gallery's two columns, and the doors at the far end.
    [-18.4, -10.9, -17.8, -10.9, 0.55], [-11.9, -10.8, -11.3, -10.8, 0.55],
    [-4.3, -10.4, -4.3, -4.9], [-4.3, -3.9, -4.3, -2.8], [-4.3, -1.7, -4.3, 2.1], [-14.4, 2.1, -13.7, 2.1], [-12.7, 2.1, -4.3, 2.1],
  ],
  blocks: [
    { kind: 'solid', ring: [[-29.3, -0.2], [-29.3, -10.4], [-25.3, -10.4], [-25.3, -2.8], [-24.3, -2.6], [-23.5, -2], [-22.9, -1.2], [-22.7, -0.2]], label: 'Trees' },
    { kind: 'solid', ring: [[-29.3, -0.2], [-14.4, -0.2], [-13.9, 0.3], [-13.9, 1.8], [-29.3, 1.8]], label: 'Trees and the old stone wall' },
    { kind: 'stairs', ring: [[-24.3, -16], [-23, -16], [-23, -10.8], [-24.3, -10.8]], label: 'Stairs up to the exit' },
    { kind: 'solid', ring: [[-29.2, -16], [-24.5, -16], [-24.5, -10.6], [-29.2, -10.6]] },
    { kind: 'solid', ring: [[-22.2, -18.1], [-10.2, -18.1], [-10.2, -15], [-21.1, -15], [-21.1, -12], [-21.6, -11.2], [-22.8, -11.2], [-22.8, -16], [-22.2, -16]] },
    { kind: 'lift', ring: [[-11.6, -0.2], [-9.2, -0.2], [-9.2, 1.9], [-11.6, 1.9]], label: 'Elevator' },
    { kind: 'stairs', ring: [[-6, -1.2], [-4.5, -1.2], [-4.5, 1.9], [-6, 1.9]] },
    {
      kind: 'solid',
      ring: [
        [-4.1, 2.3], [-4.1, -17.6], [-1.2, -20.5], [12, -20.5], [14.2, -17.9], [14.4, -6.8], [17.7, -3.9], [28.3, -3.85], [30.6, -1.2], [31, 10.8], [28.9, 13.3], [7.7, 13.65], [7.7, 17.8], [4.1, 21.7], [-14.2, 21.8], [-14.2, 2.3],
      ],
    },
  ],
  areas: [
    {
      id: 'court-tables', name: 'Tables in the middle of the court', seating: 'tables', window: true, at: [-15.2, -6.7],
      pieces: [table(-19.8, -8.3), round(-15.4, -8.4), table(-11, -8.2), round(-21.4, -5), table(-17.4, -5), table(-13, -5), table(-8.6, -5)],
    },
    { id: 'garden-tables', name: 'Tables beside the trees', seating: 'tables', at: [-17.2, -3.3], pieces: [table(-19.2, -1.9), table(-15.2, -1.9)] },
    { id: 'gallery-tables', name: 'Tables under the gallery', seating: 'tables', draw: 'last', at: [-15, -11.6], pieces: [table(-18.4, -13), round(-14.7, -13), table(-11.6, -13)] },
  ],
  rooms: [],
  sources: [
    { name: "International and Graduate Affairs Building Atrium in Western's virtual tour", url: 'https://virtualtour.uwo.ca' },
    { name: 'Photo of the tables in "Unconventional study spots on campus", The Gazette, August 2017', url: 'https://westerngazette.ca/culture/unconventional-study-spots-on-campus/article_1404d1fa-7d41-11e7-823a-afe6d1be6f90.html' },
  ],
};

export const IGAB: BuildingPlans = { buildingId: 'igab', frame: { x: 263.7, z: 38.7, turn: 9.9 }, floors: [GROUND] };
