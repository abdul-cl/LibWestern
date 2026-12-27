import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan, PlanArea, PlanBlock, Wall, XY } from '@/lib/floors/types';

/** The elevators, with a small room at either end. They are in the same place on every floor. */
const CORE: PlanBlock[] = [
  { kind: 'solid', ring: [[-10.8, 4.5], [-7.75, 2.7], [-6.7, 4.5], [-9.7, 6.3]] },
  { kind: 'lift', ring: [[-9.1, 5.4], [-7.2, 4.3], [-6, 6.5], [-7.8, 7.6]] },
  { kind: 'lift', ring: [[-8, 7.9], [-5.9, 6.7], [-4.6, 8.9], [-6.6, 10.1]], label: 'Elevators' },
  { kind: 'solid', ring: [[-7, 11], [-4, 9.2], [-3, 10.75], [-6.1, 12.55]] },
];
/** The walls round them. */
const CORE_WALLS: Wall[] = [[-7.6, 2.9, -3.1, 10.7, 0.45], [-7.75, 7.75, -5.9, 6.65, 0.3], [-9.4, 5.5, -8.6, 6.8, 0.5], [-8, 7.9, -7.2, 9.2, 0.5]];

const SOURCES: FloorPlan['sources'] = [
  { name: 'Plans and photos by the architects, Tillmann Ruth Robinson, on Arch2O', url: 'https://www.arch2o.com/fims-and-nursing-building-architects-tillmann-ruth-robinson/' },
  { name: "Panoramas of the lobby and the Creative Commons on the university's virtual tour", url: 'https://virtualtour.uwo.ca' },
  { name: 'Photo of the atrium by Conference Services', url: 'https://cateringandconferences.uwo.ca/venues' },
];

// Walls are from the architects' plan. Tables, sofas and armchairs were placed and counted on the university's panorama of the atrium:
// they get moved around, so they may stand elsewhere. Guessed: stools and chairs hidden behind something, and the bench by Room 1200.
const FIRST: FloorPlan = {
  floor: '1st',
  basis: 'furniture',
  outline: [
    [24.3, -31.6], [33.2, -16.5], [5.55, -0.55], [5.55, 15.3], [35.6, 15.3], [35.6, 13.5], [43.1, 13.5], [43.1, 16.7], [38.8, 16.7], [38.8, 31.8], [-12.2, 31.8],
    [-17.2, 22.9], [-22.4, 25.9], [-25, 21.3], [-34.6, 26.8], [-38.3, 20.3], [-33, 17.4], [-35.5, 13], [-28.5, 8.8], [-36, -5], [-12.1, -19], [-8.4, -12.4],
  ],
  walls: [
    // The lecture rooms on either side of the hall from the west entrance.
    [-2.95, -2.55, -12, 2.65], [-12, 2.65, -14, 3.85, 0.5], [-14.6, 1.8, -21.8, -10.5], [-14.6, 1.8, -13.8, 1.25], [-21.8, -10.5, -20.7, -11.1], [-8.3, -12.3, -2.95, -2.55],
    [-24, -8.9, -17.2, 3.1], [-25.1, -8.4, -24, -8.9], [-17.2, 3.1, -18.1, 3.7], [-16, 4.9, -26.9, 11],
    [-22.9, 11.8, -14.4, 6.8], [-14.4, 6.8, -13.6, 8.1], [-12.7, 5.3, -7.7, 14.2], [-7.7, 14.2, -7, 15.5, 0.1], [-8.2, 17.2, -17.1, 22.3, 0.4], [-22.7, 12.7, -17.1, 22.3],
    // The rooms along the north wing.
    [-4.9, -14.1, -1.9, -8.7, 0.5], [-4.2, -7.2, 0.8, -10.1], [-1.1, -16.2, 3.4, -8.4], [3.4, -8.4, 4.5, -6.8, 0.5], [5.4, -9.4, 6, -8.4], [6, -8.4, 15.2, -13.6],
    [11.9, -23.7, 17.1, -14.6], [18.4, -15.5, 28, -20.9], [28, -20.9, 27.4, -22], [10.5, -6.4, 12.1, -4.5, 0.5], [0.75, -2.1, 1.35, -2.1, 0.6],
    // The glass at the south end of the atrium.
    [-0.3, 15.9, 0.75, 15.25, 0.12], [0.75, 15.25, 2.4, 15.25, 0.12], [4.2, 15.25, 5.5, 15.25, 0.12],
    ...CORE_WALLS,
  ],
  blocks: [
    { kind: 'room', ring: [[-35.4, -4.6], [-25.4, -10.2], [-25.1, -8.4], [-24, -8.9], [-17.2, 3.1], [-18.1, 3.7], [-17.3, 5.4], [-26.9, 11]], label: 'Room 1250' },
    { kind: 'room', ring: [[-12.2, -18.5], [-2.95, -2.6], [-13.1, 3.2], [-13.8, 1.2], [-14.6, 1.75], [-21.8, -10.5], [-20.7, -11], [-21.5, -12.9]], label: 'Room 1240' },
    { kind: 'room', ring: [[-22.9, 11.9], [-14.4, 6.9], [-13.6, 8.1], [-12.6, 7.4], [-7, 15.6], [-8.5, 16.5], [-8.2, 17.3], [-17.1, 22.4]], label: 'Room 1270' },
    { kind: 'room', ring: [[-0.9, -16.4], [11.8, -23.7], [17.1, -14.5], [15.2, -13.6], [6, -8.4], [5.4, -9.4], [3.5, -8.3]], label: 'Room 1220' },
    { kind: 'room', ring: [[12, -23.8], [24.2, -31.1], [29.3, -23.1], [27.4, -22], [28, -20.9], [18.4, -15.5], [17.9, -16.6], [17, -16]], label: 'Room 1200' },
    { kind: 'washrooms', ring: [[-8.2, -12.2], [-1.1, -16.2], [2.8, -9.2], [-4.25, -5.1]], label: 'Washrooms' },
    { kind: 'solid', ring: [[-4.25, -5], [-0.7, -7.05], [0.6, -4.85], [-1.1, -3.9], [-2.9, -2.7]] },
    { kind: 'solid', ring: [[0.8, -7.95], [2.8, -9.1], [4.2, -6.75], [2, -5.6]] },
    { kind: 'solid', ring: [[-35.2, 13.1], [-30.8, 10.6], [-28.2, 15], [-24.8, 13], [-18, 23.2], [-22.4, 25.6], [-25, 21.2], [-34.5, 26.5], [-38, 20.4], [-32.7, 17.5]] },
    ...CORE,
    { kind: 'stairs', ring: [[-3, 13.7], [1.8, 10.9], [1.8, 12.6], [-2.3, 15.2]], label: 'Stairs' },
    { kind: 'stairs', ring: [[10.6, -6.3], [16.2, -9.5], [17.3, -7.5], [12.2, -4.6]], label: 'Stairs' },
    { kind: 'solid', ring: [[18.7, -11.7], [21.1, -13.3], [22.6, -10.7], [20, -9.1]] },
    { kind: 'washrooms', ring: [[21.2, -13.4], [25.5, -16.8], [27.6, -13.5], [22.7, -10.7]] },
    { kind: 'stairs', ring: [[-15.7, 24.9], [-12.9, 23.4], [-8.5, 31.4], [-12, 31.4]], label: 'Stairs' },
    { kind: 'stairs', ring: [[35.4, 20], [36.7, 20], [36.7, 24.9], [35.4, 24.9]] },
    { kind: 'lift', ring: [[33, 21.5], [35.1, 21.5], [35.1, 24.4], [33, 24.4]] },
    { kind: 'solid', ring: [[-0.3, 16], [0.3, 17.1], [32.6, 17.3], [32.6, 26.5], [38.4, 26.5], [38.4, 31.4], [-8.1, 31.4], [-12.6, 23.4], [-5.1, 18.8]], label: 'Nursing' },
  ],
  areas: [
    {
      id: 'round-tables', name: 'Round tables in the atrium', seating: 'tables', at: [0.7, 4.75],
      pieces: [
        ['round', 1.1, 3.45, 30, 1.05, 1.05, 3], ['round', -1.4, 4.8, 90, 1.05, 1.05, 2], ['round', 0.7, 6.1, 45, 1.05, 1.05, 4], ['round', -3.6, 6.45, 15, 1.05, 1.05, 4],
        ['round', -5, 4.7, 15, 1.05, 1.05, 4], ['round', 2.25, -1.35, 0, 1.05, 1.05, 3], ['round', 3.85, 13.2, 45, 1.05, 1.05, 4],
      ],
    },
    {
      id: 'high-tables', name: 'High tables with red stools', seating: 'bar', at: [-3.2, 9.1],
      pieces: [
        ['bar', -2.74, 8.89, -30, 1.8, 0.45, 3], ['bar', -2.96, 8.51, 150, 1.8, 0.45, 3], ['bar', -5.64, 3.16, -30, 1.8, 0.45, 3], ['bar', -5.86, 2.78, 150, 1.8, 0.45, 3],
        ['bar', 10.84, -5.06, 50, 2, 0.5, 3],
      ],
    },
    {
      id: 'blue-armchairs', name: 'Blue armchairs at tables along the glass', seating: 'lounge', window: true, at: [6.6, -2.3],
      pieces: [
        ['armchair', 4.75, -0.2, 0, 0.75, 0.75, 1], ['armchair', 4.75, 1.8, 180, 0.75, 0.75, 1], ['chair', 3.95, 0.8, 0, 0.5, 0.5, 1], ['table', 4.75, 0.8, 0, 0.7, 0.7, 0],
        ['armchair', 5.45, -1.4, -120, 0.75, 0.75, 1], ['armchair', 7.15, -2.4, 60, 0.75, 0.75, 1], ['table', 6.3, -1.9, -30, 0.7, 0.7, 0],
        ['armchair', 8.05, -2.9, -120, 0.75, 0.75, 1], ['armchair', 9.75, -3.9, 60, 0.75, 0.75, 1], ['table', 8.9, -3.4, -30, 0.7, 0.7, 0],
        ['armchair', 4.65, 9.95, 0, 0.75, 0.75, 1], ['armchair', 4.55, 11.75, 180, 0.75, 0.75, 1], ['table', 4.6, 10.85, 0, 0.7, 0.7, 0],
      ],
    },
    {
      id: 'orange-sofas', name: 'Orange sofas in the middle', seating: 'lounge', at: [-0.3, 1.1],
      pieces: [['sofa', -1.79, 1.82, -120, 1.85, 0.75, 2], ['sofa', -0.7, -0.1, -30, 2.4, 0.75, 3], ['sofa', 1.3, 0.55, 60, 1.85, 0.75, 2]],
    },
    { id: 'bench', name: 'Wooden bench round the stairs', seating: 'bench', pieces: [['sofa', -0.6, 11.8, 150, 6.4, 0.55, 4], ['sofa', 2.3, 11.5, -90, 2.6, 0.55, 2]] },
    { id: 'hall-bench', name: 'Wooden bench by Room 1200', seating: 'bench', pieces: [['sofa', 21.3, -16.75, -29, 2.6, 0.5, 2]] },
  ],
  rooms: [],
  marks: [
    { at: [5.4, 6.4], label: 'Courtyard doors' }, { at: [32.4, -17.7], label: 'North-east entrance' }, { at: [-29.6, 9.6], label: 'West entrance' },
    { at: [-16.5, 23.8], label: 'South-west entrance' }, { at: [41, 16.4], label: 'South-east entrance' },
  ],
  sources: SOURCES,
};

/** The FIMS Creative Commons, at the north entrance. */
const COMMONS: PlanArea[] = [
  {
    id: 'commons-armchairs', name: 'Pink and grey armchairs at white tables', seating: 'lounge', at: [3.6, -25],
    pieces: [
      ['table', 2.3, -21.5, -37, 1.45, 0.75, 0], ['armchair', 3.26, -22.22, 53, 0.75, 0.75, 1], ['armchair', 2.13, -22.56, -37, 0.75, 0.75, 1], ['armchair', 1.33, -21.96, -37, 0.75, 0.75, 1],
      ['armchair', 1.34, -20.78, -127, 0.75, 0.75, 1], ['armchair', 2.47, -20.44, 143, 0.75, 0.75, 1], ['armchair', 3.27, -21.04, 143, 0.75, 0.75, 1],
      ['table', 5, -23.35, 10, 0.95, 0.75, 0], ['armchair', 5, -24.45, 5, 0.75, 0.75, 1], ['armchair', 3.95, -23.75, -70, 0.75, 0.75, 1], ['armchair', 4.6, -22.3, 165, 0.75, 0.75, 1],
      ['armchair', 6.05, -23.1, 100, 0.75, 0.75, 1], ['armchair', 6.3, -20.95, 60, 0.75, 0.75, 1], ['armchair', 5.4, -20.2, 150, 0.75, 0.75, 1],
    ],
  },
  {
    id: 'commons-high-tables', name: 'Two high tables with stools', seating: 'bar', at: [5, -19.4],
    pieces: [
      ['bar', 7.81, -18.35, -120, 1.3, 0.38, 2], ['bar', 7.49, -18.16, 60, 1.3, 0.38, 2], ['bar', 2.46, -17.35, -120, 1.3, 0.38, 2], ['bar', 2.14, -17.16, 60, 1.3, 0.38, 2],
    ],
  },
  { id: 'commons-bench', name: 'Wooden bench under the screen', seating: 'bench', at: [-0.6, -22.6], pieces: [['sofa', 0.25, -22.55, -80, 2.8, 0.55, 2]] },
];

// Walls, benches and counters are from the architects' plan, the tables along the railing from a photo. The Creative Commons is from the
// university's panorama of it, chair by chair. Guessed: the tables by the windows and the red armchairs, from a drawing made before it was built.
const SECOND: FloorPlan = {
  floor: '2nd',
  basis: 'furniture',
  outline: [
    [-28.45, -31.4], [-0.4, -31.4], [-0.4, -30.1], [7.7, -30.1], [7.7, -31.4], [24.45, -31.4], [33.1, -16.5], [8.4, -2.2], [8.4, 13.5], [44, 13.5], [44, 31.8], [-12.1, 31.8],
    [-20.7, 16.6], [-22.4, 17.7], [-26.5, 10.8], [-24.6, 9.6], [-41.7, -20.1], [-44.4, -18.6], [-46.3, -22], [-38.9, -25.8],
  ],
  walls: [
    // The lecture rooms, with their doors set back from the hall.
    [-41.5, -20.1, -31.3, -26.2], [-31.3, -26.2, -26.6, -18], [-26.6, -18, -27.5, -17.4], [-27.5, -17.4, -27, -16.5], [-35.9, -10, -25.3, -15.7],
    [-25.3, -15.7, -20.2, -7], [-20.2, -7, -21.2, -6.4], [-21.2, -6.4, -20.8, -5.6], [-29.8, 0.6, -20.4, -4.9], [-19.3, 0.4, -16.2, 5.7], [-23.5, 10.9, -14.9, 6.1],
    [-14.6, 8.5, -13.9, 8.1], [-13.9, 8.1, -8.7, 17.4], [-16.4, 23.9, -8.7, 19.5],
    // The glass porch at the north entrance.
    [2.65, -27.1, 7.7, -27.1, 0.12], [2.65, -30.1, 2.65, -29.3, 0.12], [2.65, -27.6, 2.65, -27.1, 0.12],
    // Washrooms.
    [-15.6, -4.9, -13.9, -2], [-13.2, -0.4, -11.6, 2.1], [-11.6, 2.1, -5.3, -1.5],
    ...CORE_WALLS,
  ],
  blocks: [
    { kind: 'room', ring: [[-41.4, -20], [-31.3, -26.1], [-26.7, -18], [-27.5, -17.4], [-26.6, -15.8], [-35.9, -10.4]], label: 'Room 2210' },
    { kind: 'room', ring: [[-35.7, -9.8], [-25.3, -15.6], [-20.3, -7], [-21.2, -6.4], [-20.4, -4.9], [-29.8, 0.4]], label: 'Room 2220' },
    { kind: 'room', ring: [[-29.6, 0.8], [-21.9, -3.7], [-19.3, 0.4], [-16.2, 5.7], [-15.9, 6.4], [-23.6, 10.7]], label: 'Room 2230' },
    { kind: 'room', ring: [[-23.4, 11.1], [-15, 6.4], [-14.6, 8.5], [-13.9, 8.1], [-8.7, 17.4], [-9.5, 17.8], [-8.7, 19.3], [-16.4, 23.7], [-20.6, 16.7], [-22.4, 17.5], [-26.3, 10.9], [-24.7, 9.9]], label: 'Room 2240' },
    { kind: 'solid', ring: [[-21.8, -3.8], [-18.9, -5.4], [-16.4, -1.3], [-19.3, 0.4]] },
    { kind: 'stairs', ring: [[-46, -21.9], [-40.5, -24.8], [-38.6, -21.9], [-44.3, -18.9]] },
    { kind: 'solid', ring: [[-28.2, -31.1], [-10, -31.1], [-10, -27.7], [-13.3, -27.7], [-13.3, -25.9], [-11, -24.2], [-6.4, -16], [-18, -9.3], [-28.1, -27.9]], label: 'FIMS' },
    { kind: 'solid', ring: [[-9.8, -31.1], [-0.6, -31.1], [-0.6, -27.1], [-1.6, -27.1], [-1.6, -24.3], [-0.4, -24.3], [0.2, -20.8], [-1.8, -19.7], [4.4, -7.7], [1.8, -6.3], [-9.8, -26.6]] },
    { kind: 'solid', ring: [[1.8, -16], [3.65, -17], [3.9, -16.8], [5.85, -17.95], [6.6, -16.7], [9.3, -18.4], [13.1, -12], [6.3, -8.3]] },
    { kind: 'solid', ring: [[7.4, -23.9], [8.1, -23.8], [8.6, -22.9], [7.4, -22.9]] },
    { kind: 'solid', ring: [[8.1, -31.2], [24.3, -31.2], [32.8, -16.6], [25.4, -12.4], [23.7, -15.6], [20.8, -13.7], [15.8, -10.5], [14.5, -15], [12.4, -16.3], [8.1, -23.8]] },
    { kind: 'solid', ring: [[7.5, -6.2], [13.1, -9.6], [15, -6.3], [9.2, -2.9]] },
    { kind: 'stairs', ring: [[14.5, -7.4], [16.2, -9.1], [20.5, -11.4], [21.2, -10.4]], label: 'Stairs' },
    { kind: 'solid', ring: [[-17.5, -7.9], [-5.8, -14.5], [-0.3, -5.2], [-5.2, -2.3], [-9.2, -9], [-15.5, -5.5]] },
    { kind: 'washrooms', ring: [[-15.4, -5.4], [-9.3, -8.8], [-5.3, -1.6], [-11.6, 2]], label: 'Washrooms' },
    ...CORE,
    { kind: 'void', ring: [[0.4, -1.6], [4.8, 6.1], [1.2, 8.2], [1.4, 10.2], [-2.4, 12.4], [-3, 10.9], [-7.5, 2.9]], label: 'Atrium below' },
    { kind: 'stairs', ring: [[-2.2, 12.8], [1.7, 10.5], [1.5, 8.5], [5, 6.5], [6, 8.7], [6, 10.9], [-1, 15]], label: 'Stairs' },
    { kind: 'stairs', ring: [[2.9, -3.3], [4.8, -4.4], [6, -2.2], [4.2, -1.1]] },
    { kind: 'void', ring: [[5.35, -4.4], [7.3, -5.5], [8.6, -2.9], [4.8, -0.6], [4.6, -1], [6.3, -2.1]] },
    { kind: 'stairs', ring: [[-14.7, 26.2], [-11.9, 24.9], [-8.6, 31.4], [-11.8, 31.4]], label: 'Stairs' },
    { kind: 'solid', ring: [[5, 13.7], [43.7, 13.7], [43.7, 31.5], [-8.3, 31.5], [-12.4, 24.3], [-5, 19.5], [-2.6, 18.3]], label: 'Nursing' },
  ],
  areas: [
    ...COMMONS.map(a => ({ ...a, spot: 'fims-commons' })),
    {
      id: 'counter', spot: 'fims-nursing-2', name: 'Counter looking over the atrium', seating: 'bar', outlets: 'most', at: [5.2, 2.6],
      pieces: [...row(4, 0.91, 1.58, ['bar', 1.57, -0.11, -120, 1.45, 0.42, 2]), ['bar', 6.04, -5.15, 150, 1.45, 0.42, 2]],
    },
    { id: 'railing-tables', spot: 'fims-nursing-2', name: 'Small tables along the railing', seating: 'tables', at: [-3.4, -0.4], pieces: row(3, -1.73, 1, ['table', -1.55, -1.17, 60, 0.75, 0.75, 2]) },
    { id: 'window-tables', spot: 'fims-nursing-2', name: 'Tables by the courtyard windows', seating: 'tables', window: true, at: [7.1, 7.6], pieces: [['table', 7, 6.4, 0, 0.75, 0.75, 2], ['table', 7.1, 12.1, 0, 0.75, 0.75, 2]] },
    {
      id: 'benches', spot: 'fims-nursing-2', name: 'Wooden benches by the lecture rooms', seating: 'bench',
      pieces: [
        ...row(3, 1.04, 1.81, ['sofa', -29.59, -24, -120, 1.45, 0.45, 1]), ...row(4, 1.09, 1.89, ['sofa', -23.77, -13.93, -120, 1.45, 0.45, 1]),
        ...row(4, 1.05, 1.83, ['sofa', -13.11, 9.05, -120, 1.45, 0.45, 1]),
      ],
    },
    { id: 'red-chairs', spot: 'fims-nursing-2', name: 'Red armchairs behind the elevators', seating: 'lounge', pieces: [['armchair', -3.7, 12.5, 56, 0.75, 0.75, 1], ['armchair', -4.2, 14.05, 157, 0.75, 0.75, 1]] },
  ],
  rooms: [],
  marks: [{ at: [5.6, -29.6], label: 'North entrance' }, { at: [-37.3, -26.2], label: 'North-west entrance' }],
  sources: [...SOURCES, { name: "FIMS Academic Advising, on who the Creative Commons is for", url: 'https://academicadvising.fims.uwo.ca/' }],
};

const LIBRARY_ROOM: XY[] = [
  [19.1, -31.7], [34.4, -31.7], [34.4, -21], [32.4, -20.9], [32.4, -19.5], [24.8, -19.5], [24.8, -16.1], [19.2, -16.1], [19.2, -17.1], [15.1, -17.1], [15.1, -19.4], [7.5, -19.4], [7.5, -18.2], [3.7, -18.2],
  [3.7, -20.8], [7.6, -23.1], [7.6, -22.7], [19.1, -22.7],
];
/** The FIMS Graduate Library, Room 3020. */
const GRAD_LIBRARY: PlanArea[] = [
  {
    id: 'library-window-tables', name: 'Tables and armchairs by the terrace', seating: 'tables', window: true, at: [30, -25.7],
    pieces: [
      ...row(3, 0, 2.7, ['table', 33.15, -30.2, 0, 1.6, 1.2, 4]),
      ['round', 33, -22.4, 0, 0.9, 0.9, 0], ['armchair', 32, -22.4, -90, 0.75, 0.75, 1], ['armchair', 33.95, -22.4, 90, 0.75, 0.75, 1], ['armchair', 33, -21.5, 180, 0.75, 0.75, 1],
    ],
  },
  { id: 'library-big-table', name: 'Tables by the service desk', seating: 'tables', outlets: 'most', at: [24, -22.9], pieces: [['table', 23.7, -21.6, 0, 3.2, 1.3, 8], ['round', 21.3, -28.6, 90, 1, 1, 2]] },
  {
    id: 'library-carrels', name: 'Study carrels behind the shelves', seating: 'carrels', outlets: 'most', at: [27.1, -29.9],
    pieces: row(2, 3.8, 0, ['desk', 24.9, -30.4, 90, 0.95, 0.65, 1], ['desk', 24.9, -29.4, 90, 0.95, 0.65, 1], ['desk', 25.6, -30.4, -90, 0.95, 0.65, 1], ['desk', 25.6, -29.4, -90, 0.95, 0.65, 1]),
  },
  { id: 'library-computers', name: 'Computer bar', seating: 'bar', outlets: 'most', at: [28.9, -20.1], pieces: [['bar', 28.9, -19.95, 180, 4.8, 0.5, 4]] },
];

// Walls are from the architects' small plan of the finished building, the Graduate Library's furniture from its own photos (its exact places are
// guessed). The tables along the railing are in a photo. The other furniture is from a drawing made before it was built, so it may have changed.
const THIRD: FloorPlan = {
  floor: '3rd',
  basis: 'plan',
  outline: [
    [-49, -31.9], [-0.7, -31.9], [-0.7, -30], [7.6, -30], [7.6, -31.9], [34.6, -31.9], [34.6, -13.5], [8.4, -13.5], [8.4, 13.4], [32.8, 13.4], [32.8, 9.9], [44.1, 9.9],
    [44.1, 26.8], [14, 31.6], [-12.1, 31.8], [-42.2, -20.4], [-44.5, -19.1], [-46.3, -22.6], [-44.3, -23.8],
  ],
  walls: [
    // The lecture rooms.
    [-20, -8.5, -12.9, 4.6], [-12.9, 4.6, -13.6, 5.4], [-22.8, -8.7, -21.2, -7.9], [-32.1, -3.4, -22.9, -8.7], [-22.6, 12.4, -12, 6.2], [-13.4, 9.1, -7.9, 18.3], [-16.5, 24.2, -8.5, 19.7],
    [-12.1, -13.7, -3.9, -18.4], [-3.9, -18.4, -1.8, -14.5], [-1.8, -14.5, 0, -15.3], [0, -15.3, 4.3, -7.9], [4.3, -7.7, 0.8, -5.8, 0.12], [-0.4, -5.1, -4, -3.1, 0.12],
    // Washrooms.
    [-15.4, -5.1, -13.9, -2.4], [-13.2, -1, -11.7, 1.5], [-11.7, 1.5, -5.7, -2],
    // The graduate lounge and library, and the small rooms in it.
    [11.2, -31.6, 11.2, -28.2], [15.1, -31.6, 15.1, -28.2], [19.1, -31.6, 19.1, -28.2], [11.2, -28.2, 19.1, -28.2], [12.4, -26.9, 19.1, -26.9], [19.1, -26.9, 19.1, -22.7], [12.4, -22.7, 19.1, -22.7],
    [12.4, -26.9, 12.4, -22.7], [7.5, -22.7, 11.2, -22.7], [11.2, -26.7, 11.2, -22.7], [11, -19.4, 11, -16.2], [14.9, -19.4, 14.9, -16.2], [7.5, -19.4, 14.9, -19.4],
    [-10.9, -31.6, -5.4, -21], [-0.6, -29.9, -0.6, -18.3], [-0.6, -18.3, 3.5, -18.3], [-2.7, -22.5, -0.7, -22.5, 0.12],
    [7.5, -30, 7.5, -23.2, 0.12], [7.5, -23.2, 3.6, -20.9, 0.12], [3.6, -20.9, 3.6, -18.2, 0.12], [3.6, -18.2, 7.5, -18.2],
    [7.5, -16.1, 15.1, -16.1], [15.1, -16.1, 15.1, -17.1], [15.1, -17.1, 16.3, -17.1], [17.9, -17.1, 19.2, -17.1], [19.2, -17.1, 19.2, -16.1], [19.2, -16.1, 24.8, -16.1],
    [24.8, -16.1, 24.8, -19.5], [24.8, -19.5, 32.4, -19.5], [32.4, -19.5, 32.4, -20.9], [32.4, -20.9, 34.5, -20.9], [4.2, -7.7, 5.4, -7.6, 0.3],
    ...CORE_WALLS,
  ],
  blocks: [
    { kind: 'room', ring: [[-32, -3.2], [-22.8, -8.5], [-21.2, -7.8], [-20.1, -8.3], [-13, 4.6], [-13.6, 5.4], [-12.2, 6.1], [-22.7, 12.2]], label: 'Lecture room' },
    { kind: 'room', ring: [[-22.4, 12.5], [-15, 8.2], [-14.4, 9.3], [-13.4, 9.1], [-7.9, 18.3], [-8.5, 19.6], [-16.5, 24]], label: 'Lecture room' },
    { kind: 'solid', ring: [[-11.9, 10.9], [-10.7, 10.1], [-8, 13], [-10, 14.6]] },
    { kind: 'solid', ring: [[-41.4, -18.6], [-31.2, -23.7], [-25, -13.2], [-24.7, -11.3], [-22.9, -8.8], [-32.4, -3.5]] },
    { kind: 'stairs', ring: [[-46, -22.5], [-41.1, -24.7], [-39.4, -22], [-44.3, -19.4]] },
    { kind: 'solid', ring: [[-39.7, -26.4], [-35.4, -26.4], [-34.7, -25.2], [-38.2, -23.1]] },
    { kind: 'solid', ring: [[-48.6, -31.6], [-11.1, -31.6], [-5.6, -21.1], [-18.7, -13.2], [-21.3, -11.7], [-22, -14.5], [-29.5, -26], [-31.3, -28.2], [-46.7, -28.2]], label: 'FIMS' },
    { kind: 'room', ring: [[-10.7, -31.7], [-0.8, -31.7], [-0.8, -22.5], [-4.6, -22.1], [-5.3, -21.1]], label: 'Graduate student lounge' },
    { kind: 'void', ring: [[-0.3, -29.6], [7.2, -29.6], [7.2, -23.3], [3.3, -21], [3.3, -18.6], [-0.3, -18.6]], label: 'North entrance below' },
    { kind: 'room', ring: [[7.6, -31.7], [19, -31.7], [19, -28.3], [19, -22.8], [7.6, -22.8]], label: 'Meeting rooms' },
    { kind: 'room', ring: [[7.6, -19.3], [14.9, -19.3], [14.9, -16.2], [7.6, -16.2]] },
    { kind: 'shelves', ring: [[23, -27.9], [31.4, -27.9], [31.4, -23.4], [23, -23.4]], turn: 0 },
    { kind: 'desk', ring: [[19.5, -22.2], [20.6, -22.2], [20.6, -18.4], [19.5, -18.4]], label: 'Service desk' },
    { kind: 'solid', ring: [[3.6, -18.1], [7.4, -18.1], [7.4, -16], [3.6, -16]] },
    { kind: 'stairs', ring: [[27.2, -17], [34.4, -17], [34.4, -13.8], [27.2, -13.8]], label: 'Stairs' },
    { kind: 'room', ring: [[-12.1, -13.6], [-3.9, -18.3], [-1.8, -14.4], [0, -15.2], [4.2, -7.8], [-4, -3.1], [-7.4, -8.7], [-9.2, -8.4]], label: 'Classroom' },
    { kind: 'solid', ring: [[-18.7, -10.7], [-12.2, -13.6], [-9.3, -8.6], [-15.4, -5.3]] },
    { kind: 'washrooms', ring: [[-15.4, -5.2], [-9.2, -8.7], [-5.7, -2.1], [-11.7, 1.4]], label: 'Washrooms' },
    { kind: 'solid', ring: [[-9.1, -8.3], [-7.4, -8.7], [-4, -3.1], [-5.6, -2.2]] },
    ...CORE,
    { kind: 'void', ring: [[-7.2, 2.7], [0.6, -1.9], [4.9, 6], [-3, 10.5]], label: 'Atrium below' },
    { kind: 'stairs', ring: [[-2.9, 10.9], [5, 6.4], [5.8, 7.8], [-2.1, 12.4]], label: 'Stairs' },
    { kind: 'void', ring: [[-1.9, 12.7], [4.9, 8.8], [5, 10.5], [4, 11], [-1.5, 13.9]] },
    { kind: 'stairs', ring: [[3.1, -3.3], [4.9, -4.3], [7.5, 0.3], [5.6, 1.2]] },
    { kind: 'stairs', ring: [[-14.7, 26.2], [-11.9, 24.9], [-8.6, 31.4], [-11.8, 31.4]], label: 'Stairs' },
    { kind: 'solid', ring: [[-5.8, 16.6], [4.3, 11.2], [5.2, 13.6], [33.1, 13.6], [33.1, 10.1], [43.9, 10.1], [43.9, 26.6], [13.9, 31.4], [-8.4, 31.4], [-11.4, 25.6], [-4.7, 22.1], [-3.5, 21.5]], label: 'Nursing' },
  ],
  areas: [
    { id: 'railing-tables', spot: 'fims-nursing-stairs', name: 'Small tables along the railing', seating: 'tables', pieces: row(5, 1.56, -0.9, ['table', -6.76, 1.65, 60, 0.75, 0.75, 2]) },
    { id: 'big-tables', spot: 'fims-nursing-stairs', name: 'Two large tables near the Graduate Library', seating: 'tables', at: [5.2, -9.4], pieces: [['table', 3.3, -13.3, -30, 2.3, 1.3, 4], ['table', 4.72, -10.73, -30, 2.3, 1.3, 4]] },
    { id: 'stools', spot: 'fims-nursing-stairs', name: 'Stools over the north entrance', seating: 'bar', pieces: [['bar', 0.9, -17.68, 0, 2.35, 0.45, 3]] },
    { id: 'round-table', spot: 'fims-nursing-stairs', name: 'Round table by the window', seating: 'tables', window: true, pieces: [['round', 7.1, -4, 45, 1.05, 1.05, 4]] },
    { id: 'bench', spot: 'fims-nursing-stairs', name: 'Bench along the corridor windows', seating: 'bench', window: true, pieces: row(4, 4.4, 0, ['sofa', 10.7, -13.98, 180, 1.45, 0.45, 1]) },
    ...GRAD_LIBRARY.map(a => ({ ...a, spot: 'fims-grad-library', room: LIBRARY_ROOM })),
  ],
  rooms: [],
  sources: [
    ...SOURCES,
    { name: "Photos on the FIMS Graduate Library's site", url: 'https://lib.fims.uwo.ca/galleries/virtual-tour-of-the-library/' },
    { name: "Ivey students' study spots, 2023", url: 'https://www.ivey.uwo.ca/hba/blog/2023/11/saving-weldon-western-s-lesser-known-study-spots/' },
  ],
};

export const FIMS_NURSING: BuildingPlans = { buildingId: 'fims-nursing', frame: { x: 237.6, z: 196.85, turn: 16.7 }, floors: [FIRST, SECOND, THIRD] };
