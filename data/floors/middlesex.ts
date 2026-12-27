import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan, PlanArea, PlanBlock, XY } from '@/lib/floors/types';

const HALL: XY[] = [[-28.2, -17.9], [-1, -17.9], [-1, 2.8], [-3.7, 1.85], [-28.2, 0.7]];

// Only the outer walls, the hall's number of seats and its size are known; this is the middle of the building's straight wing.
// Where in the building the hall is, which way it faces and how its rows stand are guesses.
const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'sketch',
  outline: [[-32, -17.9], [2.7, -17.9], [2.7, 4.1], [-3.7, 1.85], [-32, 0.55]],
  walls: [],
  blocks: [
    { kind: 'solid', ring: [[-32, -17.9], [-28.2, -17.9], [-28.2, 0.7], [-32, 0.55]] },
    { kind: 'solid', ring: [[-1, -17.9], [2.7, -17.9], [2.7, 4.1], [-1, 2.8]] },
  ],
  areas: [
    {
      id: 'hall', name: 'Lecture Hall 110', seating: 'lecture', room: HALL,
      pieces: [
        ...row(13, 0, 0.95, ['bar', -14.6, -13.5, 0, 8.1, 0.4, 15]),
        ...row(10, -0.29, 0.9, ['bar', -22.5, -12.3, 18, 5.4, 0.4, 10]), ...row(10, 0.29, 0.9, ['bar', -6.7, -12.3, -18, 5.4, 0.4, 10]),
      ],
    },
  ],
  rooms: [],
  marks: [{ at: [-14.6, -15.9], label: 'Front' }],
  sources: [
    { name: "Tourism London on Western's halls", url: 'https://londontourism.ca/western-university' },
    { name: 'List of large classrooms in the Senate minutes, 2009', url: 'https://www.uwo.ca/univsec/senate/minutes/2009/r0906scup_app1.pdf' },
  ],
};

/** Up to the corner with the clock tower, after which the building bends south. */
const CORNER: XY[] = [[2.7, -17.9], [2.7, -20.3], [10.8, -19.9], [14.9, -18.9], [14.9, 9.1], [12, 10.7], [9.2, 6.5], [3.2, 4.2], [-3.7, 1.8]];

/** The corner is drawn the same on both floors. */
const AT_CORNER: PlanBlock[] = [
  { kind: 'solid', ring: [[2.9, -20], [10.8, -19.7], [14.7, -18.7], [14.7, -8], [11, -9.8], [2.9, -9.8]] },
  { kind: 'stairs', ring: [[8.4, -4.6], [11.4, -4.6], [11.4, 3], [8.4, 3]], label: 'Stairs' },
  { kind: 'solid', ring: [[0.4, -7.4], [8.2, -7.4], [8.2, 5.7], [3.2, 3.9], [0.4, 2.9]] },
];

/** `n` rows of desks with computers, all facing the board at the west end of a lab. */
const desks = (n: number, x: number, y: number, seats: number): PlanArea['pieces'] => row(n, 1.75, 0, ['desk', x, y, -90, seats * 0.9, 0.75, seats]);

// Only the labs' numbers, seats and what is in them are published; the rows of desks are as in the panorama of one of them.
// Guessed: where on the floor each lab is (even numbers on the north side, odd on the south), their sizes, the hallway and the stairs.
const SECOND: FloorPlan = {
  floor: '2nd',
  basis: 'sketch',
  outline: [[-47, -21.4], [-32.9, -22.2], [-32, -17.9], ...CORNER, [-36.2, 0.3], [-43.6, 0], [-43.8, -4.2], [-46.9, -4.2]],
  walls: [],
  blocks: [
    { kind: 'solid', ring: [[-46.8, -21.2], [-33, -22], [-32.2, -18], [-42.8, -18], [-42.8, -9.8], [-46.8, -9.8]] },
    { kind: 'solid', ring: [[-32.6, -17.7], [-22.6, -17.7], [-22.6, -9.8], [-32.6, -9.8]] },
    { kind: 'solid', ring: [[0.4, -17.7], [2.7, -17.7], [2.7, -9.8], [0.4, -9.8]] },
    { kind: 'solid', ring: [[-46.7, -7.4], [-33, -7.4], [-33, 0.2], [-43.4, -0.2], [-43.6, -4.4], [-46.7, -4.4]] },
    { kind: 'solid', ring: [[-22.4, -7.4], [0.2, -7.4], [0.2, 2.8], [-3.7, 1.6], [-22.4, 0.7]] },
    ...AT_CORNER,
  ],
  areas: [
    {
      id: 'lab-230', name: 'Lab 230', seating: 'carrels', at: [-37, -10.7], room: [[-42.6, -17.8], [-32.8, -17.8], [-32.8, -9.8], [-42.6, -9.8]],
      pieces: desks(4, -39.6, -14.6, 6),
    },
    {
      id: 'lab-235', name: 'Lab 235', seating: 'carrels', at: [-27.2, -6.5], room: [[-32.8, -7.4], [-22.6, -7.4], [-22.6, 0.7], [-32.8, 0.3]],
      pieces: desks(4, -29.6, -2.9, 6),
    },
    {
      id: 'lab-240', name: 'Lab 240', seating: 'carrels', note: 'The printer is in here', at: [-17, -10.5], room: [[-22.4, -17.8], [-12.2, -17.8], [-12.2, -9.8], [-22.4, -9.8]],
      pieces: [...desks(3, -19.2, -14.3, 7), ...desks(1, -13.95, -14.3, 6)],
    },
    {
      id: 'lab-244', name: 'Lab 244', seating: 'carrels', note: 'These computers run Linux', at: [-5.6, -10.7], room: [[-12, -17.8], [0.2, -17.8], [0.2, -9.8], [-12, -9.8]],
      pieces: desks(5, -8.7, -14.6, 6),
    },
  ],
  rooms: [],
  marks: [{ at: [11.6, 7.6], label: 'Clock tower' }],
  sources: [
    { name: 'Computer Science rooms, Science Technology Services', url: 'https://sts.uwo.ca/facilities/cs/index.html' },
    { name: "Panorama of a computer lab in Western's virtual tour, 2023", url: 'https://virtualtour.uwo.ca/uwo/home/featured-tours/' },
  ],
};

const ROOM_325: XY[] = [[-21.5, -7.4], [-10, -7.4], [-10, 1.3], [-21.5, 0.8]];

const IN_325: PlanArea[] = [
  {
    id: 'stations', name: 'Round tables with a screen each', seating: 'tables', outlets: 'most', at: [-13.4, -3],
    pieces: [['round', -11.5, -5, 0, 1.5, 1.5, 6], ['round', -11.5, -1.2, 0, 1.5, 1.5, 6], ['round', -14.9, -0.3, 0, 1.5, 1.5, 6]],
  },
  { id: 'long-table', name: 'Long table', seating: 'tables', at: [-19.4, -4.1], pieces: [['table', -19.3, -2.5, 0, 2.8, 1.2, 6]] },
  { id: 'window-counter', name: 'Counter at the window', seating: 'bar', window: true, at: [-18.6, 1.9], pieces: [['bar', -19.4, 0.5, 180, 2.6, 0.5, 3]] },
  {
    id: 'armchairs', name: 'Armchairs', seating: 'lounge', at: [-15.6, -6.6],
    pieces: [['armchair', -16.9, -5.1, -90, 0.8, 0.8, 1], ['armchair', -14.9, -5.4, 90, 0.8, 0.8, 1], ['armchair', -14.9, -4.3, 90, 0.8, 0.8, 1]],
  },
];

// How the room is laid out was measured in its panorama and photos; its 30 seats and three stations are published.
// Guessed: where on the floor it is (an odd number, so on the south side) and that its windows look south; the hallway and the stairs.
const THIRD: FloorPlan = {
  floor: '3rd',
  basis: 'sketch',
  outline: [[-32, -17.9], ...CORNER, [-32, 0.5]],
  walls: [],
  blocks: [
    { kind: 'solid', ring: [[-31.8, -17.7], [2.7, -17.7], [2.7, -9.8], [-31.8, -9.8]] },
    { kind: 'solid', ring: [[-31.8, -7.4], [-21.7, -7.4], [-21.7, 0.7], [-31.8, 0.3]] },
    { kind: 'solid', ring: [[-9.8, -7.4], [0.2, -7.4], [0.2, 2.8], [-3.7, 1.6], [-9.8, 1.3]] },
    { kind: 'desk', ring: [[-21.3, -7.2], [-18.7, -7.2], [-18.7, -6.5], [-21.3, -6.5]], label: 'Printer' },
    ...AT_CORNER,
  ],
  areas: IN_325.map(a => ({ ...a, room: ROOM_325 })),
  rooms: [],
  marks: [{ at: [-13, -8.6], label: 'Room 325' }, { at: [11.6, 7.6], label: 'Clock tower' }],
  sources: [
    { name: 'Photos of room 325, Science Technology Services', url: 'https://sts.uwo.ca/facilities/cs/mc325.html' },
    { name: "Panorama of the room in Western's virtual tour, 2023", url: 'https://virtualtour.uwo.ca/uwo/home/featured-tours/' },
  ],
};

export const MIDDLESEX: BuildingPlans = { buildingId: 'middlesex', frame: { x: 424.8, z: -177.6, turn: 34.6 }, floors: [MAIN, SECOND, THIRD] };
