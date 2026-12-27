import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan } from '@/lib/floors/types';

// Walls are from the plan. Most furniture was placed from four of the Libraries' photos and may be a metre off.
// Guessed: two of the three tables by the windows, the long table at the north end, and how many computers there are.
const SECOND: FloorPlan = {
  floor: '2nd',
  basis: 'plan',
  outline: [
    [-15.25, -10.6], [-8.85, -10.6], [-8.85, -11.7], [17.2, -11.7], [17.2, 4.95], [13.6, 4.95], [13.6, 9.6], [14.1, 9.6], [14.1, 15.5], [9.4, 15.5], [9.4, 20.65],
    [-11.4, 20.65], [-11.4, 22.8], [-16.9, 22.8], [-17, 5.95], [-15.25, 5.95],
  ],
  walls: [
    // The old outer wall between the Annex and the Reading Room, with its doorways.
    [-17, 6.17, -11.3, 6.17, 0.45], [-9, 6.17, 1.35, 6.17, 0.45], [3.7, 6.17, 5.55, 6.17, 0.45], [7.9, 6.17, 9.3, 6.17, 0.45],
    // Pillars of the Annex, and the notice board by the copier.
    [-9.45, -4.27, -8.85, -4.27, 0.55], [-3.7, -4.27, -3.1, -4.27, 0.55], [3.3, -4.27, 3.9, -4.27, 0.55],
    [-9.45, 3.1, -8.85, 3.1, 0.55], [-3.7, 3.1, -3.1, 3.1, 0.55], [3.3, 3.1, 3.9, 3.1, 0.55], [3.9, 2.85, 5, 2.85, 0.1],
    // Offices.
    [9.85, -11.6, 9.85, -7.6], [9.85, -6.65, 9.85, -3.8], [9.85, -2.85, 9.85, 0], [9.85, 1, 9.85, 3.15], [9.85, 3.15, 11.6, 3.15], [11.6, 3.15, 11.6, 4.1],
    [9.85, -6.65, 13.1, -6.65], [9.85, -2.85, 13.1, -2.85], [9.85, 1, 13.1, 1], [13.1, -11.6, 13.1, -7.6], [13.1, -6.65, 13.1, -3.8], [13.1, -2.85, 13.1, 0],
    // Behind the Info Desk, the entrance and the elevator.
    [9, 9.65, 13.5, 9.65], [9.1, 10.8, 9.1, 15.3], [9.1, 15.4, 14, 15.4], [5.65, 15.05, 9.2, 15.05], [5.65, 15.05, 5.65, 15.7], [5.65, 17.3, 5.65, 20.2], [9.2, 17.3, 9.2, 20.5, 0.4],
    [5.65, 17.95, 9.2, 17.95], [8.1, 17.95, 8.1, 20.3], [-16.9, 20.4, -16.2, 20.4, 0.45], [-15, 20.4, 9.2, 20.4, 0.45],
  ],
  blocks: [
    { kind: 'room', ring: [[9.9, -11.6], [17.1, -11.6], [17.1, 4.9], [11.6, 4.9], [11.6, 3.15], [9.9, 3.15]], label: 'Staff offices' },
    { kind: 'solid', ring: [[8, 5.2], [13.6, 5.2], [13.6, 7.65], [8, 7.65]] },
    { kind: 'lift', ring: [[11.4, 7.75], [13.5, 7.75], [13.5, 9.5], [11.4, 9.5]] },
    { kind: 'room', ring: [[9.1, 9.75], [14, 9.75], [14, 15.4], [9.1, 15.4]] },
    { kind: 'desk', ring: [[5.1, 10.8], [8.9, 10.8], [8.9, 14.9], [5.1, 14.9]], label: 'Info Desk' },
    { kind: 'lift', ring: [[5.75, 18.05], [8, 18.05], [8, 20.2], [5.75, 20.2]], label: 'Elevator' },
    { kind: 'stairs', ring: [[-15, 20.75], [-11.5, 20.75], [-11.5, 22.7], [-15, 22.7]], label: 'Stairs to the stacks' },
    // The Annex.
    { kind: 'shelves', ring: [[-14.9, -10.2], [-10.8, -10.2], [-10.8, 0.2], [-14.9, 0.2]], turn: 0 },
    { kind: 'shelves', ring: [[-14.9, 2.95], [-10.8, 2.95], [-10.8, 5.6], [-14.9, 5.6]], turn: 0 },
    // The Reading Room: bookcases at the end, and shelves standing out from both long walls.
    { kind: 'shelves', ring: [[-16.65, 7.2], [-16.2, 7.2], [-16.2, 19.2], [-16.65, 19.2]], turn: 90 },
    { kind: 'shelves', ring: [[-12.25, 6.4], [-11.65, 6.4], [-11.65, 9.45], [-12.25, 9.45]], turn: 90 },
    { kind: 'shelves', ring: [[-8.2, 6.4], [-7.6, 6.4], [-7.6, 9.45], [-8.2, 9.45]], turn: 90 },
    { kind: 'shelves', ring: [[-3.95, 6.4], [-3.35, 6.4], [-3.35, 9.45], [-3.95, 9.45]], turn: 90 },
    { kind: 'shelves', ring: [[0.2, 6.4], [0.8, 6.4], [0.8, 9.45], [0.2, 9.45]], turn: 90 },
    { kind: 'shelves', ring: [[-12.25, 17.2], [-11.65, 17.2], [-11.65, 20.15], [-12.25, 20.15]], turn: 90 },
    { kind: 'shelves', ring: [[-8.2, 17.2], [-7.6, 17.2], [-7.6, 20.15], [-8.2, 20.15]], turn: 90 },
    { kind: 'shelves', ring: [[-3.95, 17.2], [-3.35, 17.2], [-3.35, 20.15], [-3.95, 20.15]], turn: 90 },
    { kind: 'shelves', ring: [[0.2, 17.2], [0.8, 17.2], [0.8, 20.15], [0.2, 20.15]], turn: 90 },
  ],
  areas: [
    {
      id: 'glass-tables', name: 'Tables by the stained-glass window', seating: 'tables', window: true, at: [-9.1, 10.7],
      pieces: [-6.4, -9.35, -11.5].flatMap(x => row(2, 0, 2.7, ['table', x, 12.4, 90, 1.87, 1, 6])),
    },
    {
      id: 'desk-tables', name: 'Reading Room tables near the Info Desk', seating: 'tables', at: [-1.7, 16.6],
      pieces: [-0.45, -2.95].flatMap(x => row(2, 0, 2.7, ['table', x, 12.4, 90, 1.87, 1, 6])),
    },
    { id: 'window-tables', name: 'Tables by the Reading Room windows', seating: 'tables', window: true, pieces: row(3, 4.1, 0, ['table', -9.8, 17.9, 90, 1.87, 1, 6]) },
    { id: 'shelf-tables', name: 'Tables between the Reading Room shelves', seating: 'tables', pieces: row(2, 4.2, 0, ['table', -5.85, 8.6, 90, 1.87, 1, 6]) },
    { id: 'long-tables', name: 'Two long tables in the Annex', seating: 'tables', pieces: row(5, 1.81, 0, ['table', -7.7, -0.7, 0, 1.81, 0.9, 6], ['table', -7.7, 1.85, 0, 1.81, 0.9, 6]) },
    { id: 'north-table', name: 'Long table at the north end of the Annex', seating: 'tables', pieces: row(3, 1.81, 0, ['table', -1.8, -7.9, 0, 1.81, 0.9, 6]) },
    { id: 'booths', name: 'Booths in the Annex', seating: 'booths', pieces: row(3, 3.1, 0, ['booth', -3.6, -3.05, 90, 1.4, 2.3, 4]) },
    { id: 'computers', name: 'Computers along the old stone wall', seating: 'carrels', pieces: row(8, 1.3, 0, ['desk', -8.55, 4.95, 180, 1.2, 0.75, 1]) },
    {
      id: 'sofa', name: 'Sofa and armchairs by the offices', seating: 'lounge',
      pieces: [['sofa', 9.2, 2.1, 90, 2.1, 0.85, 3], ...row(2, 0, 1.1, ['armchair', 7.2, 1.3, -90, 0.75, 0.75, 1])],
    },
  ],
  rooms: [],
  marks: [{ at: [7.4, 16.5], label: 'Entrance' }],
  sources: [
    { name: "Western Libraries' Space Master Plan, 2017 (page 28)", url: 'https://www.lib.uwo.ca/files/spacemasterplan/spacemasterplan.pdf' },
    { name: "Photos on the Law Library's study space page", url: 'https://www.lib.uwo.ca/law/studyspace.html' },
    { name: "Photo of the Reading Room on the Law Library's home page", url: 'https://www.lib.uwo.ca/law/index.html' },
  ],
};

export const LAW: BuildingPlans = { buildingId: 'law', frame: { x: -58.11, z: 141.85, turn: -4 }, floors: [SECOND] };
