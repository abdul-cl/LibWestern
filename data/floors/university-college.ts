import type { BuildingPlans, FloorPlan, Piece, PlanBlock, Wall, XY } from '@/lib/floors/types';

const SOURCES: FloorPlan['sources'] = [
  { name: 'Photos of the University College renewal, architects Tillmann Ruth Robinson', url: 'https://atrr.ca/projects/education/western-university-university-college-renewal/' },
  { name: 'Section drawing of the student commons, University College town hall meeting' },
];

const OUTLINE: XY[] = [
  [-6.5, -56.7], [-1.35, -56.75], [-1.35, -59.3], [10.3, -59.3], [10.35, -56.75], [19.85, -57.1], [19.9, -45.4], [10.9, -45.15], [10.85, -26.5], [8.3, -26.5], [8.4, -15.75], [18.15, -15.9], [18.4, -5.55], [10.85, -5.55], [10.7, 13.4], [21.3, 13.45], [21.3, 21],
  [17.95, 21.3], [18.95, 51.35], [1.75, 51.8], [-19.8, 51.5], [-19.9, 38], [-5.3, 38.05], [-5.5, -1.6], [-31.25, -1.7], [-31.4, -25.25], [-21.1, -25.4], [-20.6, -15.5], [-5.45, -15.65], [-5.3, -23.1], [-6.5, -23.1],
];

/** The hallway runs the length of the building, the commons are on its west side and Conron Hall is on its east side. */
const AROUND: PlanBlock[] = [
  {
    kind: 'solid',
    ring: [
      [-6.3, -56.5], [-1.15, -56.55], [-1.15, -59.1], [10.1, -59.1], [10.15, -56.55], [19.65, -56.9], [19.7, -45.6], [10.7, -45.35], [10.65, -26.3], [8.1, -26.3], [8.2, -15.55], [17.95, -15.7], [18.2, -5.75], [10.65, -5.75], [10.5, 13.2], [3.5, 13.2], [3.5, -12],
      [0.1, -12], [0.1, 14.2], [-5.1, 14.2], [-5.3, -1.8], [-31.05, -1.9], [-31.2, -25.05], [-21.3, -25.2], [-20.8, -15.3], [-5.25, -15.45], [-5.1, -23.3], [-6.3, -23.3],
    ],
  },
  { kind: 'solid', ring: [[3.5, 13.5], [21.1, 13.65], [21.1, 20.8], [3.5, 21.1]], label: 'Tower' },
  { kind: 'stairs', ring: [[-5.1, 14.5], [-1.4, 14.5], [-1.4, 20.6], [-5.1, 20.6]], label: 'Stairs' },
  { kind: 'solid', ring: [[-19.7, 38.2], [-5.1, 38.2], [-5.1, 35.8], [0.1, 35.8], [0.1, 51.5], [-19.6, 51.3]] },
  { kind: 'stairs', ring: [[0.4, 46.5], [3.2, 46.5], [3.2, 51.3], [0.4, 51.3]] },
];
const HALL_WALLS: Wall[] = [[0.2, -12, 0.2, 14.3], [3.4, -12, 3.4, 23], [0.2, 35.6, 0.2, 51.6], [-5.2, 20.75, 0.2, 20.75], [-5.2, 35.6, 0.2, 35.6]];
const CONRON: XY[] = [[3.6, 21.5], [17.75, 21.5], [18.75, 51.15], [3.6, 51.5]];

/** Two armchairs that face each other over a small table. */
const pair = (x: number, y: number): Piece[] => [['armchair', x, y - 0.85, 0, 1.05, 0.8, 1], ['table', x, y, 0, 0.9, 0.55, 0], ['armchair', x, y + 0.85, 180, 1.05, 0.8, 1]];
/** Two blue sofas for two that face each other over a table; `turn` 0: north and south of it. */
const sofas = (x: number, y: number, turn: 0 | 90): Piece[] => {
  const [dx, dy] = turn ? [0.95, 0] : [0, 0.95];
  return [['sofa', x + dx, y - dy, turn, 1.5, 0.75, 2], ['table', x, y, turn, 1.2, 0.7, 0], ['sofa', x - dx, y + dy, turn - 180, 1.5, 0.75, 2]];
};

// The commons, the hallway, the stairs and Conron Hall are placed from the section drawing and photos. Everything grey is not known.
// The counter, one blue sofa set and three pairs of armchairs are in the photos; the second sofa set and the fourth pair are guesses.
const SECOND: FloorPlan = {
  floor: '2nd',
  basis: 'sketch',
  outline: OUTLINE,
  walls: [...HALL_WALLS, [3.4, 23, 3.4, 51.5], [-5.2, 24.6, -0.6, 24.6], [-0.2, 28, 0.2, 28, 0.9], [-0.2, 32.6, 0.2, 32.6, 0.9]],
  blocks: [...AROUND, { kind: 'solid', ring: CONRON }, { kind: 'solid', ring: [[-5.1, 20.9], [0.1, 20.9], [0.1, 24.4], [-5.1, 24.4]] }],
  areas: [
    { id: 'window-armchairs', name: 'Armchairs along the windows', seating: 'lounge', window: true, spot: 'uc-commons-2', at: [-3.4, 35.1], pieces: [26.4, 28.9, 31.4, 33.9].flatMap(y => pair(-4.4, y)) },
    { id: 'wall-counter', name: 'Counter with outlets on the wood wall', seating: 'bar', outlets: 'most', spot: 'uc-commons-2', at: [-2, 25.5], pieces: [['bar', -1.95, 24.95, 0, 2.6, 0.45, 4]] },
    { id: 'blue-sofas', name: 'Blue sofas by the hallway', seating: 'lounge', spot: 'uc-commons-2', at: [-1.2, 30.4], pieces: [...sofas(-1.2, 28.1, 0), ...sofas(-1.2, 32.6, 0)] },
    { id: 'hall-bench', name: 'Bench in the hallway', seating: 'bench', outlets: 'none', spot: 'uc-commons-2', at: [6, 30.2], pieces: [['sofa', 3, 30.2, 90, 1.6, 0.45, 2]] },
  ],
  rooms: [],
  sources: SOURCES,
};

// The counter, a blue sofa with a table, the bench and the doors of Conron Hall are in the photos; the other sofas are guesses.
const THIRD: FloorPlan = {
  floor: '3rd',
  basis: 'sketch',
  outline: OUTLINE,
  walls: [
    ...HALL_WALLS, [3.4, 23, 3.4, 23.6], [3.4, 25.4, 3.4, 28], [3.4, 29.8, 3.4, 51.5],
    [-0.2, 27.3, 0.2, 27.3, 0.9], [-5.2, 27.8, 0.2, 27.8, 0.1], [0.2, 27.8, 0.2, 35.6, 0.1],
  ],
  blocks: [...AROUND, { kind: 'room', ring: CONRON, label: 'Conron Hall' }, { kind: 'void', ring: [[-5.1, 27.9], [0.1, 27.9], [0.1, 35.4], [-5.1, 35.4]], label: 'Open to the 2nd floor' }],
  areas: [
    { id: 'rail-counter', name: 'High counter over the opening', seating: 'bar', outlets: 'most', window: true, spot: 'uc-commons-3', at: [-2.7, 26.2], pieces: [['bar', -2.85, 27.45, 180, 4.4, 0.5, 6]] },
    { id: 'blue-sofas', name: 'Blue sofas', seating: 'lounge', spot: 'uc-commons-3', at: [-2.5, 24.6], pieces: [...sofas(-1.25, 22.9, 90), ...sofas(-3.75, 22.9, 90)] },
    { id: 'hall-bench', name: 'Bench by the doors of Conron Hall', seating: 'bench', outlets: 'none', spot: 'uc-commons-3', at: [7.6, 26.7], pieces: [['sofa', 3, 26.7, 90, 1.6, 0.45, 2]] },
  ],
  rooms: [],
  sources: SOURCES,
};

// The counter, the sofa and the table by the window are in one photo; the counter's last two stools are outside it.
const FOURTH: FloorPlan = {
  floor: '4th',
  basis: 'sketch',
  outline: OUTLINE,
  walls: [...HALL_WALLS, [3.4, 23, 3.4, 51.5], [-5.2, 24.6, 0, 24.6, 0.1], [0, 24.6, 0, 31.7, 0.1], [-5.2, 31.8, 0.2, 31.8], [0.2, 31.8, 0.2, 35.6]],
  blocks: [
    ...AROUND, { kind: 'void', ring: CONRON, label: 'Upper part of Conron Hall' },
    { kind: 'void', ring: [[-5.1, 24.7], [-0.1, 24.7], [-0.1, 31.6], [-5.1, 31.6]], label: 'Open to the floors below' },
    { kind: 'solid', ring: [[-5.1, 32], [0.1, 32], [0.1, 35.4], [-5.1, 35.4]] },
  ],
  areas: [
    { id: 'rail-counter', name: 'High counter over the opening', seating: 'bar', outlets: 'most', window: true, spot: 'uc-commons-4', at: [5.2, 28.2], pieces: [['bar', 0.35, 28.2, -90, 6.4, 0.5, 9]] },
    { id: 'window-sofa', name: 'Sofa and table by the window', seating: 'lounge', window: true, spot: 'uc-commons-4', at: [-2, 23.9], pieces: [['sofa', -3.4, 21.35, 0, 2.2, 0.8, 3], ['desk', -3.7, 22.3, 0, 1.5, 0.75, 2]] },
  ],
  rooms: [],
  sources: SOURCES,
};

export const UNIVERSITY_COLLEGE: BuildingPlans = { buildingId: 'university-college', frame: { x: 183.2, z: -84.5, turn: 10.8 }, floors: [SECOND, THIRD, FOURTH] };
