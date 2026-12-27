import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan, PlanBlock, Wall, XY } from '@/lib/floors/types';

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
    { kind: 'lift', ring: [[11.4, 7.75], [13.5, 7.75], [13.5, 9.5], [11.4, 9.5]], label: 'Elevator to the stacks' },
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

// Only the outer walls and that the common room is down here are known. Its place in the basement, its size and
// all of its furniture are guesses.
const BASEMENT: FloorPlan = {
  floor: 'Basement',
  basis: 'sketch',
  outline: [
    [-21.1, -40.3], [-20.9, 0.2], [-23.4, 0.2], [-23.6, 18.8], [-25.7, 18.8], [-25.8, 23.7], [-23.4, 23.7], [-23.4, 28.6], [7.95, 27.3], [8, 30.5], [18.3, 30.1], [18.4, 34.1], [29.2, 34], [29.4, 31], [42.6, 30.3],
    [42.6, 5.7], [29.4, 5.6], [29.4, 2.1], [28.1, 2.1], [28.1, -7.2], [22.3, -7], [22.2, -24.6], [15.5, -24.6], [15.1, -40.1],
  ],
  walls: [[-9, -20, 5, -20], [5, -20, 5, -10], [-9, -20, -9, -10], [-9, -10, -3, -10], [-1.4, -10, 5, -10]],
  blocks: [
    { kind: 'solid', ring: [[-20.9, -40.1], [14.9, -39.9], [15.3, -24.4], [22, -24.4], [22.1, -6.8], [5.2, -6.8], [5.2, -20.2], [-9.2, -20.2], [-9.2, -6.8], [-20.7, -6.8]] },
    {
      kind: 'solid',
      ring: [
        [-20.7, -6.6], [27.9, -6.6], [27.9, 2.3], [29.2, 2.3], [29.2, 5.8], [42.4, 5.9], [42.4, 30.1], [29.2, 30.8], [29, 33.8], [18.6, 33.9], [18.5, 29.9], [8.2, 30.3], [8.1, 27.1], [-23.2, 28.4], [-23.2, 23.5], [-25.6, 23.5], [-25.5, 19], [-23.4, 19], [-23.2, 0.4], [-20.7, 0.4],
      ],
    },
  ],
  areas: [
    {
      id: 'common-room-sofas', name: 'Sofas and armchairs in the common room', seating: 'lounge', at: [-2, -14.1], note: 'Where in the basement this room is has not been published',
      pieces: [
        ['sofa', -6, -19, 0, 2.2, 0.85, 3], ['table', -6, -17.7, 0, 1.2, 0.6, 0], ['sofa', -6, -16.4, 180, 2.2, 0.85, 3],
        ['sofa', 2, -19, 0, 2.2, 0.85, 3], ['table', 2, -17.7, 0, 1.2, 0.6, 0], ['sofa', 2, -16.4, 180, 2.2, 0.85, 3],
        ['armchair', -2.6, -18.6, 0, 0.8, 0.8, 1], ['armchair', -1.4, -18.6, 0, 0.8, 0.8, 1],
      ],
    },
    { id: 'common-room-tables', name: 'Tables in the common room', seating: 'tables', at: [-2, -11], pieces: row(4, 3.2, 0, ['table', -6.8, -12.7, 0, 1.4, 0.8, 4]) },
  ],
  rooms: [],
  sources: [
    { name: 'Student Common Room, Western Law news, 2012', url: 'https://law.uwo.ca/news/2012/norton_rose_canada_llp_supports_student_experience.html' },
    { name: 'Wikipedia, Faculty of Law: a student lounge in the basement', url: 'https://en.wikipedia.org/wiki/University_of_Western_Ontario_Faculty_of_Law' },
  ],
};

/** The two stack levels lie right under the Reading Room and have the same walls. */
const STACK_OUTLINE: XY[] = [
  [-17, 5.95], [8.9, 5.95], [8.9, 4.95], [16.7, 4.95], [16.7, 10.85], [14.3, 10.85], [14.3, 15.5], [9.1, 15.5], [9.1, 20.65], [-11.4, 20.65], [-11.4, 22.8], [-16.9, 22.8],
];
const STACK_WALLS: Wall[] = [
  [-16.9, 6.17, 9, 6.17, 0.45], [-16.75, 6.17, -16.75, 20.4, 0.45], [9, 6.17, 9, 8.75], [9, 10.6, 9, 20.4], [9, 10.75, 14.2, 10.75], [11.35, 9.65, 13.55, 9.65],
  [-16.9, 20.35, -16.1, 20.35, 0.35], [-15, 20.35, 5.6, 20.35, 0.35], [5.6, 18, 5.6, 20.3], [5.6, 18, 8.4, 18],
  // Pillars.
  [-12.6, 10.1, -12, 10.1, 0.35], [-8.4, 10.1, -7.8, 10.1, 0.35], [-4.15, 10.1, -3.55, 10.1, 0.35], [0.05, 10.1, 0.65, 10.1, 0.35], [4.3, 10.1, 4.9, 10.1, 0.35],
  [-12.6, 16.4, -12, 16.4, 0.35], [-8.4, 16.4, -7.8, 16.4, 0.35], [-4.15, 16.4, -3.55, 16.4, 0.35],
];
const STACK_BLOCKS: PlanBlock[] = [
  { kind: 'shelves', ring: [[-14.4, 7.75], [7.4, 7.75], [7.4, 10.6], [-14.4, 10.6]], turn: 90 },
  { kind: 'shelves', ring: [[-14.4, 12], [7.4, 12], [7.4, 16.9], [-14.4, 16.9]], turn: 90 },
  { kind: 'lift', ring: [[11.4, 7.75], [13.5, 7.75], [13.5, 9.5], [11.4, 9.5]], label: 'Elevator' },
  { kind: 'solid', ring: [[9.2, 5.1], [16.5, 5.1], [16.5, 7.05], [13.6, 7.05], [13.6, 7.55], [9.2, 7.55]] },
  { kind: 'lift', ring: [[5.8, 18.2], [8.2, 18.2], [8.2, 20.4], [5.8, 20.4]] },
  { kind: 'stairs', ring: [[-15, 20.75], [-11.5, 20.75], [-11.5, 22.7], [-15, 22.7]], label: 'Stairs to the library' },
];
/** A desk stands at the end of a shelf row, and whoever sits there has their back to the next row. */
const stackAreas = (spot: string): FloorPlan['areas'] => [
  { id: 'wall-desks', name: 'Desks at the ends of the shelves', seating: 'carrels', outlets: 'most', spot, at: [-3.5, 8.3], pieces: row(16, 1.41, 0, ['desk', -14.1, 6.95, -90, 0.95, 0.6, 1]) },
  { id: 'aisle-desks', name: 'Desks along the back aisle', seating: 'carrels', outlets: 'most', spot, at: [-4.5, 16.3], pieces: row(14, 1.41, 0, ['desk', -14.1, 17.75, -90, 0.95, 0.6, 1]) },
  { id: 'end-desks', name: 'Desks by the end wall', seating: 'carrels', outlets: 'most', spot, at: [-14.8, 13.5], pieces: row(10, 0, 1.2, ['desk', -16.15, 7.7, -90, 0.95, 0.6, 1]) },
];
const STACK_SOURCES: FloorPlan['sources'] = [
  { name: "Western Libraries' Space Master Plan, 2017 (page 28)", url: 'https://www.lib.uwo.ca/files/spacemasterplan/spacemasterplan.pdf' },
  { name: "Photo of a desk in the stacks on the Law Library's study space page", url: 'https://www.lib.uwo.ca/law/studyspace.html' },
];

// Walls, shelves, pillars, stairs and elevators are from the plan, one photo shows a desk at the end of a shelf row.
// Guessed: how many desks there are, and which ends of the shelves have one.
const LOWER_STACKS: FloorPlan = {
  floor: 'Lower Stacks',
  basis: 'plan',
  outline: STACK_OUTLINE,
  walls: STACK_WALLS,
  blocks: [...STACK_BLOCKS, { kind: 'room', ring: [[9.2, 10.95], [14.1, 10.95], [14.1, 15.3], [9.2, 15.3]], label: 'Staff' }],
  areas: stackAreas('law-lower-stacks'),
  rooms: [],
  sources: STACK_SOURCES,
};

// The same as the Lower Stacks: the walls are from the plan, the number of desks and their places are a guess.
const UPPER_STACKS: FloorPlan = {
  floor: 'Upper Stacks',
  basis: 'plan',
  outline: STACK_OUTLINE,
  walls: [...STACK_WALLS, [0.05, 16.4, 0.65, 16.4, 0.35]],
  blocks: [...STACK_BLOCKS, { kind: 'void', ring: [[9.2, 10.95], [14.1, 10.95], [14.1, 15.3], [9.2, 15.3]] }],
  areas: stackAreas('law-upper-stacks'),
  rooms: [],
  sources: STACK_SOURCES,
};

export const LAW: BuildingPlans = { buildingId: 'law', frame: { x: -58.11, z: 141.85, turn: -4 }, floors: [BASEMENT, LOWER_STACKS, UPPER_STACKS, SECOND] };
