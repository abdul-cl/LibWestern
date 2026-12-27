import type { BuildingPlans, FloorPlan, Piece } from '@/lib/floors/types';

/** Four armchairs round a small table. */
const group = (x: number, y: number): Piece[] => [
  ['armchair', x - 1.05, y, -90, 0.8, 0.8, 1], ['armchair', x + 1.05, y, 90, 0.8, 0.8, 1], ['armchair', x, y - 1.05, 0, 0.8, 0.8, 1], ['armchair', x, y + 1.05, 180, 0.8, 0.8, 1],
];

/** Tables for four at every pair of these places. */
const tables = (xs: number[], ys: number[]): Piece[] => ys.flatMap(y => xs.map((x): Piece => ['table', x, y, 0, 1.8, 1, 4]));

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

export const HURON: BuildingPlans = { buildingId: 'huron', frame: { x: -213.22, z: -136.21, turn: -79.6 }, floors: [MAIN] };
