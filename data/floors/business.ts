import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan } from '@/lib/floors/types';

const SOURCES = [
  { name: "Western Libraries' Space Master Plan, 2017 (page 27)", url: 'https://www.lib.uwo.ca/files/spacemasterplan/spacemasterplan.pdf' },
  { name: "Photos on the Business Library's study space page", url: 'https://www.lib.uwo.ca/business/studyspace.html' },
  { name: "Photo of the main floor on the Business Library's home page", url: 'https://www.lib.uwo.ca/business/index.html' },
];

// The plan has walls and zones. The tables, armchairs and computers were placed from the Libraries' photos, one of them taken
// from the mezzanine. Guessed: where the cubicles are, and the two tables nearest the entrance.
const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'plan',
  outline: [
    [-12.1, -12.3], [14.8, -12.3], [14.8, -6.4], [14, -6.4], [14, -3.6], [7.4, -3.6], [7.4, 5.9], [6.9, 5.9], [6.9, 8.1], [6.3, 8.65], [-14.7, 11.15],
    [-15.9, 10.6], [-16.4, 9.4], [-16.3, 8.4], [-13.4, -11.1], [-12.9, -12],
  ],
  walls: [
    // The piers along the north windows, the pillar by the Info Desk and the wall at the door.
    [-7.1, -11.75, -7.1, -10.5, 0.45], [0.1, -11.75, 0.1, -10.5, 0.45], [7.35, -11.75, 7.35, -10.5, 0.45], [-3.4, -5.5, -2.8, -5.5, 0.6], [14.5, -12.3, 14.5, -10.4, 0.5],
    [10, -8.3, 14.8, -8.3, 0.4], [10, -6.4, 14, -6.4, 0.5], [7.6, -8.4, 7.6, -6.6, 0.7], [7.3, -6.6, 7.3, -3.6, 0.25],
    [0.6, -5.7, 0.6, -0.4, 0.1], [0.6, -5.7, 3.9, -5.7, 0.1], [4.9, -7.8, 4.9, -4.7, 0.2], [4.9, -7.8, 6, -7.8, 0.2], [4.9, -4.7, 7.3, -4.7, 0.2],
    [4.9, -3.6, 4.9, 5.8, 0.2], [0.5, -0.4, 7.3, -0.4, 0.4], [0.6, 0.8, 0.6, 2.6, 0.1], [0.5, 2.6, 7.3, 2.6, 0.2], [0.6, 3.7, 0.6, 5.7, 0.1], [0.5, 5.7, 5, 5.7, 0.3],
  ],
  blocks: [
    { kind: 'desk', ring: [[-2.5, -8.8], [3.1, -8.8], [3.1, -7], [-1, -7], [-1, -2.1], [-2.5, -2.1]], label: 'Info Desk' },
    { kind: 'stairs', ring: [[-6, 3.9], [-4.6, 4.5], [-4, 5.9], [-4.6, 7.3], [-6, 7.9], [-7.4, 7.3], [-8, 5.9], [-7.4, 4.5]], label: 'Stairs up' },
    { kind: 'lift', ring: [[10, -6.2], [14, -6.2], [14, -3.6], [10, -3.6]], label: 'Elevator' },
    { kind: 'room', ring: [[0.6, -5.7], [4.9, -5.7], [4.9, -7.8], [7.3, -7.8], [7.3, -0.4], [4.9, -0.4], [4.9, 5.7], [0.6, 5.7]], label: 'Staff offices' },
    { kind: 'solid', ring: [[4.9, -0.4], [7.3, -0.4], [7.3, 2.6], [4.9, 2.6]] },
    { kind: 'solid', ring: [[6.3, 3.8], [7.4, 3.8], [7.4, 5.9], [6.3, 5.9]] },
    { kind: 'solid', ring: [[10, -8.2], [14.8, -8.2], [14.8, -6.4], [10, -6.4]] },
  ],
  areas: [
    {
      id: 'long-tables', name: 'Long tables by the west windows', seating: 'tables', window: true, outlets: 'most',
      pieces: [...row(4, 0.49, -3.35, ['table', -12.05, 2.75, 0, 2.47, 1.4, 6], ['table', -9.58, 2.75, 0, 2.47, 1.4, 6]), ['table', -12.55, 6.1, 0, 2.47, 1.4, 6]],
    },
    {
      id: 'desk-tables', name: 'Tables in front of the Info Desk', seating: 'tables',
      pieces: [['table', -4.1, -3.1, 90, 2, 1, 4], ['table', -4.9, 0.7, 90, 2.47, 1.4, 6]],
    },
    {
      id: 'north-tables', name: 'Tables by the north windows', seating: 'tables', window: true,
      pieces: [['table', -4.05, -10.75, 0, 2.47, 1.4, 6], ['table', -1.58, -10.75, 0, 2.47, 1.4, 6], ['table', 2.2, -10.95, 0, 2.2, 1.1, 4], ['table', 5.2, -10.95, 0, 2.2, 1.1, 4]],
    },
    {
      id: 'armchairs', name: 'Leather armchairs by the Info Desk', seating: 'lounge',
      pieces: [['armchair', -5, -8.35, 0, 0.9, 0.85, 1], ['armchair', -4, -8.35, 0, 0.9, 0.85, 1], ['armchair', -5, -5.9, 180, 0.9, 0.85, 1], ['armchair', -4, -5.9, 180, 0.9, 0.85, 1]],
    },
    {
      id: 'computers', name: 'Computers and Bloomberg terminals', seating: 'carrels', note: 'Seven of the nine have Bloomberg and can be booked',
      pieces: [['desk', -1.6, 2.1, 90, 6.2, 0.6, 5], ['desk', -1, 2.1, -90, 6.2, 0.6, 4]],
    },
    {
      id: 'cubicles', name: 'Cubicles by the south windows', seating: 'carrels', window: true, draw: 'last',
      pieces: row(4, 1.2, -0.14, ['desk', 1.2, 8.5, 180, 0.95, 0.65, 1]),
    },
  ],
  rooms: [],
  marks: [{ at: [13.4, -9.4], label: 'Entrance' }],
  sources: SOURCES,
};

// Walls, study rooms and shelves are from the plan, the desks and armchairs from the Libraries' photos: tables 19 to 26 stand in
// four rows of two, with a lit divider down the middle.
const MEZZANINE: FloorPlan = {
  floor: 'Mezzanine',
  basis: 'plan',
  outline: [
    [-11.6, -12.5], [14.2, -12.5], [14.2, -4], [17.1, -4], [17.1, 7.6], [16.3, 8.4], [0, 10.6], [-15.4, 13.5], [-18.1, 10.1], [-16, 0], [-14, -10.3], [-13.1, -11.8],
  ],
  walls: [
    [13.75, -12.3, 13.75, -8.1, 0.8], [9.6, -8.45, 14.2, -8.45, 0.7], [9.6, -6.5, 14.2, -6.5, 0.4],
    [2.3, -6.45, 6.2, -6.45, 0.4], [6.2, -6.5, 8.3, -6.5, 0.25], [2.4, -5.2, 2.4, -0.5, 0.1], [2.3, -0.5, 7.4, -0.5, 0.4], [2.4, -0.5, 2.4, 4.1, 0.1],
    [2.3, 5.35, 10.7, 5.35, 0.3], [6.2, -6.5, 6.2, 5.4, 0.3], [7.55, -6.5, 7.55, 5.4, 0.35], [7.6, -3.75, 14.2, -3.75, 0.5], [10.7, -3.6, 10.7, 5.4, 0.2],
  ],
  blocks: [
    {
      kind: 'void',
      ring: [
        [-12, -9.5], [-11.2, -10.3], [7.4, -10.3], [7.4, -8.3], [-5.5, -8.3], [-5.5, 3.6], [-6.9, 4.1], [-7.45, 5.55], [-6.9, 7], [-5.4, 7.55], [-4, 7], [-3.5, 6.1], [-3, 5.55],
        [1, 5.55], [1, 8.05], [-13.8, 9.9], [-14.7, 9],
      ],
      label: 'Open to the main floor',
    },
    { kind: 'stairs', ring: [[-5.5, 3.6], [-6.9, 4.1], [-7.45, 5.55], [-6.9, 7], [-5.4, 7.55], [-4, 7], [-3.5, 6.1], [-5.4, 5.55]], label: 'Stairs down' },
    { kind: 'lift', ring: [[10, -6.4], [14.2, -6.4], [14.2, -3.8], [10, -3.8]], label: 'Elevator' },
    { kind: 'stairs', ring: [[10.1, -8.1], [14.2, -8.1], [14.2, -6.7], [10.1, -6.7]] },
    { kind: 'solid', ring: [[6.2, -6.4], [7.5, -6.4], [7.5, 5.4], [6.2, 5.4]] },
    { kind: 'solid', ring: [[7.6, -3.6], [10.7, -3.6], [10.7, 5.4], [7.6, 5.4]] },
    { kind: 'shelves', ring: [[-11.4, -12], [13.2, -12], [13.2, -11.6], [-11.4, -11.6]], turn: 0 },
    { kind: 'shelves', ring: [[-13.5, -9.8], [-13.1, -9.7], [-16.95, 9.1], [-17.35, 9]], turn: 101 },
    { kind: 'shelves', ring: [[-14.5, 12.5], [0, 9.7], [10.7, 8.1], [10.7, 8.5], [0, 10.1], [-14.5, 12.9]], turn: -10 },
    { kind: 'shelves', ring: [[16.25, -3], [16.6, -3], [16.6, 7.4], [16.25, 7.4]], turn: 90 },
  ],
  areas: [
    {
      id: 'lit-desks', name: 'Lit desks over the main floor', seating: 'carrels', outlets: 'most',
      pieces: row(4, 0, 3.15, ['desk', -3.1, -6.95, 180, 2.6, 0.65, 3], ['desk', -3.1, -6.3, 0, 2.6, 0.65, 3], ['desk', -0.5, -6.95, 180, 2.6, 0.65, 3], ['desk', -0.5, -6.3, 0, 2.6, 0.65, 3]),
    },
    {
      id: 'buds-table', name: "Big table in Bud's Corner", seating: 'tables', window: true, at: [13.7, 3.6],
      pieces: [['table', 13.7, 2, 0, 3.2, 1.3, 8], ['chair', 11.7, 2, 0, 0.6, 0.6, 1], ['chair', 15.7, 2, 0, 0.6, 0.6, 1]],
    },
    {
      id: 'buds-armchairs', name: "Armchairs in Bud's Corner", seating: 'lounge', window: true, at: [13.7, -1.5],
      pieces: [
        ...row(2, 1.1, 0, ['armchair', 12.6, -2.8, 0, 0.85, 0.85, 1]), ['armchair', 11.5, -1.5, -90, 0.85, 0.85, 1], ['armchair', 15.7, -1.5, 90, 0.85, 0.85, 1],
        ...row(2, 0, 1.05, ['armchair', 11.6, 5.7, -90, 0.85, 0.85, 1]), ['armchair', 15.7, 5.6, 90, 0.85, 0.85, 1],
      ],
    },
  ],
  rooms: [
    { eid: 9332, ring: [[2.4, -6.3], [6.1, -6.3], [6.1, -0.6], [2.4, -0.6]] },
    { eid: 9331, ring: [[2.4, -0.4], [6.1, -0.4], [6.1, 5.3], [2.4, 5.3]] },
  ],
  sources: SOURCES,
};

export const BUSINESS: BuildingPlans = {
  buildingId: 'business',
  frame: { x: -237.89, z: 425.03, turn: -21.6 },
  floors: [MAIN, MEZZANINE],
};
