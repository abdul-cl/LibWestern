import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan, Piece } from '@/lib/floors/types';

/** Four armchairs round a small table. */
const group = (x: number, y: number): Piece[] => [
  ['armchair', x - 1.05, y, -90, 0.8, 0.8, 1], ['armchair', x + 1.05, y, 90, 0.8, 0.8, 1], ['armchair', x, y - 1.05, 0, 0.8, 0.8, 1], ['armchair', x, y + 1.05, 180, 0.8, 0.8, 1],
];

/** Tables for four at every pair of these places. */
const tables = (xs: number[], ys: number[]): Piece[] => ys.flatMap(y => xs.map((x): Piece => ['table', x, y, 0, 1.8, 1, 4]));

// One level below the main floor. Walls, stairs and the three rooms are from Huron's own map, which cuts off the far 9 m: there the main floor's outline is used.
// The library's page puts carrels round the edge. Guessed: how many there are, where the shelves stand, and which room has which letter.
const UPPER_STACKS: FloorPlan = {
  floor: 'Upper Stacks',
  basis: 'plan',
  outline: [[-15.15, -10.72], [15.15, -10.72], [15.15, 10.72], [-0.36, 10.72], [-0.36, 15.1], [-4.9, 15.1], [-4.9, 11], [-15.15, 11]],
  walls: [
    // Between the two halves of the stacks, and the hallway to the rooms.
    [-0.5, -0.7, -0.5, 5.95, 0.45], [-0.4, 5.95, 15.1, 5.95], [-0.36, 7, 0.45, 7], [1.4, 7, 5.95, 7], [6.85, 7, 8.95, 7], [9.85, 7, 13.6, 7], [14.5, 7, 15.1, 7],
    [-0.36, 7, -0.36, 10.7], [5.6, 7, 5.6, 10.6], [8.65, 7, 8.65, 10.6], [11.75, 7, 11.75, 10.6],
    // The other stairs, and the way to the elevator.
    [-15.1, 7.3, -9.45, 7.3], [-9.45, 7.3, -9.45, 9.75], [-9.45, 10.55, -9.45, 11], [-7.6, 9.8, -2.75, 9.8], [-1.6, 9.8, -0.36, 9.8], [-4.8, 11, -2.45, 11], [-2.45, 11, -2.45, 13.2],
    [-2.45, 14.3, -2.45, 15], [-0.36, 10.7, -0.36, 15],
  ],
  blocks: [
    { kind: 'room', ring: [[5.7, 7.1], [8.55, 7.1], [8.55, 10.5], [5.7, 10.5]], label: 'Room E' },
    { kind: 'room', ring: [[8.75, 7.1], [11.65, 7.1], [11.65, 10.5], [8.75, 10.5]], label: 'Room F' },
    { kind: 'room', ring: [[11.85, 7.1], [15.05, 7.1], [15.05, 10.5], [11.85, 10.5]], label: 'Room G' },
    { kind: 'stairs', ring: [[1.8, 7.4], [5.45, 7.4], [5.45, 10.5], [1.8, 10.5]], label: 'Stairs to the Commons' },
    { kind: 'stairs', ring: [[-14, 7.4], [-11.4, 7.4], [-11.4, 10.9], [-14, 10.9]], label: 'Stairs' },
    { kind: 'stairs', ring: [[-7.5, 9.9], [-4.3, 9.9], [-4.3, 10.8], [-7.5, 10.8]] },
    { kind: 'lift', ring: [[-4.75, 12.6], [-2.6, 12.6], [-2.6, 15], [-4.75, 15]], label: 'Elevator' },
    { kind: 'solid', ring: [[-4.75, 11.1], [-2.6, 11.1], [-2.6, 12.5], [-4.75, 12.5]] },
    { kind: 'shelves', ring: [[-12.4, -8], [-2, -8], [-2, -2.2], [-12.4, -2.2]], turn: 90 },
    { kind: 'shelves', ring: [[-12.4, -0.8], [-2, -0.8], [-2, 5.4], [-12.4, 5.4]], turn: 90 },
    { kind: 'shelves', ring: [[1.4, -8], [12.4, -8], [12.4, -2.2], [1.4, -2.2]], turn: 90 },
    { kind: 'shelves', ring: [[1.4, -0.8], [12.4, -0.8], [12.4, 4.4], [1.4, 4.4]], turn: 90 },
  ],
  areas: [
    { id: 'carrels-south', name: 'Carrels along the south wall', seating: 'carrels', pieces: row(8, 0, 2, ['desk', -14.75, -8.4, -90, 1, 0.65, 1]) },
    { id: 'carrels-west', name: 'Carrels along the west wall', seating: 'carrels', pieces: [...row(7, 1.7, 0, ['desk', -12.2, -10.3, 0, 1, 0.65, 1]), ...row(7, 1.7, 0, ['desk', 2, -10.3, 0, 1, 0.65, 1])] },
    { id: 'carrels-north', name: 'Carrels along the north wall', seating: 'carrels', pieces: row(8, 0, 1.8, ['desk', 14.75, -8.4, 90, 1, 0.65, 1]) },
  ],
  rooms: [],
  marks: [{ at: [3.5, 6.5], label: 'Ramp' }],
  sources: [
    { name: "Huron's Administration Wing map, 2024", url: 'https://huronu.ca/wp-content/uploads/HUR2444-Huron-Administration-Wing-Map-2024-Legal-Vertical-FA.pdf' },
    { name: "Huron University Library's page on its study spaces", url: 'https://huronu.ca/library/' },
  ],
};

// Rooms, doors and stairs are from Huron's own map. How the seats stand, and how many there are in each room, is a guess: only the kinds are published.
// Also guessed: where the desks and the reference shelves stand, and the way into the Commons, which the map leaves out.
const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'plan',
  outline: [[-15.15, -10.72], [15.15, -10.72], [15.15, 10.72], [-0.36, 10.72], [-0.36, 15.7], [-4.55, 15.7], [-4.55, 16.71], [-10, 16.71], [-10, 13.46], [-15.15, 13.46]],
  walls: [
    // The Reading Room.
    [-0.36, -10.7, -0.36, 8], [-0.36, 9.9, -0.36, 10.7], [-15.1, 4.15, -6.67, 4.15], [-4.49, 4.15, -0.36, 4.15],
    // Left of the Service Desk.
    [-8.44, 4.15, -8.44, 5.88], [-8.44, 6.99, -8.44, 8.73], [-15.1, 8.73, -8.44, 8.73], [-9.47, 8.73, -9.47, 9.49], [-9.47, 10.6, -9.47, 12.39], [-15.1, 11.29, -9.47, 11.29],
    // The entrance and the elevator.
    [-10, 12.39, -7.86, 12.39], [-6.73, 12.39, -4.55, 12.39], [-10, 12.39, -10, 13.46], [-4.55, 12.39, -4.55, 15.7], [-6.23, 11.24, -1.93, 11.24], [-6.23, 11.24, -6.23, 12.39],
    [-1.93, 11.24, -1.93, 13.7], [-1.93, 14.8, -1.93, 15.7],
    // Rooms along the Commons.
    [9.96, -3.59, 9.96, 1.01], [9.96, 2.12, 9.96, 2.68], [9.96, 3.81, 9.96, 6.31], [9.96, 7.4, 9.96, 10.7], [9.96, -5, 15.1, -5], [9.96, 2.42, 15.1, 2.42], [9.96, 6.03, 15.1, 6.03],
    [11.8, -1.29, 15.1, -1.29, 0.12], [2, 7.21, 5.94, 7.21], [7.09, 7.21, 9.96, 7.21], [5.64, 7.21, 5.64, 10.7],
  ],
  blocks: [
    { kind: 'desk', ring: [[-4.3, 5.8], [-1.3, 5.8], [-1.3, 8.8], [-4.3, 8.8]], label: 'Service Desk' },
    { kind: 'desk', ring: [[8.6, 4], [9.7, 4], [9.7, 6.1], [8.6, 6.1]], label: 'Research help' },
    { kind: 'room', ring: [[10.05, -4.9], [15.05, -4.9], [15.05, -1.35], [10.05, -1.35]], label: 'CURL Studio 1' },
    { kind: 'room', ring: [[10.05, -1.25], [15.05, -1.25], [15.05, 2.3], [10.05, 2.3]], label: 'CURL Studio 2' },
    { kind: 'room', ring: [[10.05, 2.55], [15.05, 2.55], [15.05, 5.9], [10.05, 5.9]] },
    { kind: 'room', ring: [[10.05, 6.15], [15.05, 6.15], [15.05, 10.6], [10.05, 10.6]], label: 'Offices' },
    { kind: 'room', ring: [[5.75, 7.3], [9.85, 7.3], [9.85, 10.6], [5.75, 10.6]] },
    { kind: 'room', ring: [[-15.05, 4.25], [-8.55, 4.25], [-8.55, 8.6], [-15.05, 8.6]], label: 'Offices' },
    { kind: 'stairs', ring: [[2.2, 7.3], [5.55, 7.3], [5.55, 10.6], [2.2, 10.6]], label: 'Stairs to the stacks' },
    { kind: 'stairs', ring: [[-15.05, 8.85], [-9.6, 8.85], [-9.6, 11.2], [-15.05, 11.2]], label: 'Stairs to the mezzanine' },
    { kind: 'solid', ring: [[-15.05, 11.4], [-9.6, 11.4], [-9.6, 12.3], [-10.1, 12.3], [-10.1, 13.35], [-15.05, 13.35]] },
    { kind: 'solid', ring: [[-6.15, 11.35], [-2.05, 11.35], [-2.05, 12.7], [-4.45, 12.7], [-4.45, 12.3], [-6.15, 12.3]] },
    { kind: 'lift', ring: [[-4.45, 12.8], [-2.05, 12.8], [-2.05, 15.6], [-4.45, 15.6]], label: 'Elevator' },
    { kind: 'shelves', ring: [[-0.95, -9.9], [-0.5, -9.9], [-0.5, 3.4], [-0.95, 3.4]], turn: 90 },
  ],
  areas: [
    { id: 'reading-far', name: 'Reading Room tables at the far end', seating: 'tables', outlets: 'most', pieces: tables([-12.9, -9.6, -6.3, -3], [-8.6, -5.4]) },
    { id: 'reading-door', name: 'Reading Room tables near the door', seating: 'tables', outlets: 'most', pieces: [...tables([-12.9, -9.6, -6.3, -3], [-2.2]), ...tables([-12.9, -9.6], [1])] },
    { id: 'commons-tables', name: 'Group tables in the Huron Commons', seating: 'tables', outlets: 'most', noise: 'social', pieces: tables([2.2, 6.7], [-8.6, -5.5, -2.4]) },
    { id: 'commons-soft', name: 'Soft seating in the Huron Commons', seating: 'lounge', noise: 'social', pieces: [group(2.2, 1.6), group(6.3, 1.6), group(2.2, 5.1)].flat() },
    { id: 'alcove', name: 'Alcove off the Huron Commons', seating: 'tables', noise: 'social', pieces: tables([12.6], [-9, -6.7]) },
  ],
  rooms: [],
  marks: [{ at: [-7.3, 14.4], label: 'Entrance' }],
  sources: [
    { name: "Huron's Administration Wing map, 2024", url: 'https://huronu.ca/wp-content/uploads/HUR2444-Huron-Administration-Wing-Map-2024-Legal-Vertical-FA.pdf' },
    { name: "Huron University Library's page on its study spaces", url: 'https://huronu.ca/library/' },
    { name: "CURL Studio 1 and 2 on the library's booking pages", url: 'https://huronuc.libcal.com/space/9780' },
  ],
};

export const HURON: BuildingPlans = { buildingId: 'huron', frame: { x: -213.22, z: -136.21, turn: -79.6 }, floors: [UPPER_STACKS, MAIN] };
