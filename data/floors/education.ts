import type { BuildingPlans, FloorPlan, Piece } from '@/lib/floors/types';

/** A square table with a chair on each side. */
const table = (x: number, y: number): Piece[] => [
  ['table', x, y, 0, 0.95, 0.95, 2], ['chair', x - 0.78, y, 0, 0.44, 0.44, 1], ['chair', x + 0.78, y, 0, 0.44, 0.44, 1],
];

// Only the Education Resource Centre, room 1135, measured from the Libraries' photo of it.
// Guessed: where in the building the room is (the view from its windows fits this side), and how long it is.
const GROUND: FloorPlan = {
  floor: 'Ground',
  basis: 'sketch',
  outline: [[0, 0], [8.4, 0], [8.4, 14.6], [0, 14.6]],
  walls: [],
  blocks: [
    { kind: 'shelves', ring: [[0.05, 0.7], [0.45, 0.7], [0.45, 13.9], [0.05, 13.9]], turn: 90 },
    { kind: 'shelves', ring: [[7.95, 0.7], [8.35, 0.7], [8.35, 13.9], [7.95, 13.9]], turn: 90 },
    { kind: 'shelves', ring: [[4.95, 4.6], [5.6, 4.6], [5.6, 7.9], [4.95, 7.9]], turn: 90 },
    { kind: 'shelves', ring: [[4.95, 10], [5.6, 10], [5.6, 13.6], [4.95, 13.6]], turn: 90 },
    { kind: 'shelves', ring: [[2, 1.5], [4, 1.5], [4, 1.9], [2, 1.9]], turn: 0 },
    { kind: 'desk', ring: [[4.2, 0.4], [5.2, 0.4], [5.2, 1.1], [4.2, 1.1]], label: 'Computer' },
  ],
  areas: [
    { id: 'window-table', name: 'Table by the tall windows', seating: 'tables', window: true, pieces: table(2.45, 4.1) },
    { id: 'middle-table', name: 'Middle table', seating: 'tables', pieces: table(2.05, 6.7) },
    { id: 'far-table', name: 'Table farthest from the windows', seating: 'tables', pieces: table(3, 9.6) },
  ],
  rooms: [],
  sources: [{ name: "Photo and text on the Education Resource Centre's study space page", url: 'https://www.lib.uwo.ca/education/studyspace.html' }],
};

export const EDUCATION: BuildingPlans = { buildingId: 'education', frame: { x: -232.87, z: 896.62, turn: -22 }, floors: [GROUND] };
