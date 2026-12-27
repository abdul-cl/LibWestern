import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan, Piece, XY } from '@/lib/floors/types';

const SOURCES: FloorPlan['sources'] = [
  { name: "The design plans shown at Western's Thames Hall town hall meeting, December 2018 (pages 17 to 26)", url: 'https://www.uwo.ca/fm/pdf/ThamesHall2018_Dec3Townhall.pdf' },
  { name: "Photos by the architects, aTRR", url: 'https://atrr.ca/projects/education/western-university-thames-hall-renovations/' },
  { name: "Thames Hall Common Space in Western's virtual tour", url: 'https://virtualtour.uwo.ca' },
  { name: 'Photos in the School of Kinesiology newsletter, November 2022', url: 'https://www.uwo.ca/fhs/kin/about/newsletters/thames_hall_nov_2022.html' },
];

const OUTLINE: XY[] = [
  [-27.4, 23.3], [-27.4, 16], [-28.7, 15.2], [-28.7, 12], [-27.4, 11.2], [-27.4, -9.8], [-28.6, -9.8], [-28.6, -15.8], [-29.7, -15.8], [-29.7, -23.3], [-26.7, -23.3], [-26.7, -30.2], [-20.7, -30.2],
  [-20.7, -34.2], [-8.9, -34.2], [-8.9, -37.1], [0.2, -37.1], [0.2, -34.2], [14.7, -34.2], [14.7, -16.6], [35, -16.6], [35, 17.1], [21.5, 17.1], [21.5, 27.9], [20.9, 27.9], [20.9, 31.4], [14.9, 31.4],
  [14.9, 32.2], [0.1, 32.2], [0.1, 35], [-8.8, 35], [-8.8, 32.2], [-20.4, 32.2], [-20.4, 31.7], [-29.2, 31.7], [-29.2, 23.3],
];

/** Two white tables for four pushed end to end. */
const pair = (x: number, y: number): Piece[] => row(2, 1.8, 0, ['table', x - 0.9, y, 0, 1.8, 0.75, 4]);
const round = (x: number, y: number): Piece => ['round', x, y, 0, 1.5, 1.5, 6];

// Walls and rooms are from the design plans of 2018, the kinds of seats from photos taken since. The tables are on wheels and move:
// where each one stands, and how many are out, is a guess.
const SECOND: FloorPlan = {
  floor: '2nd',
  basis: 'plan',
  outline: OUTLINE,
  walls: [
    // The west side of the corridor, with the doors.
    [-20.4, -30, -20.4, -26.2], [-20.4, -23.9, -20.4, -20.3], [-20.4, -19, -20.4, -13], [-20.4, -11.6, -20.4, -7.2], [-20.4, -5.7, -20.4, -2.7], [-20.4, -1.7, -20.4, 7.8], [-20.4, 9, -20.4, 11.8],
    [-20.4, 13.2, -20.4, 17.5], [-20.4, 18.6, -20.4, 20.7], [-20.4, 21.8, -20.4, 25], [-20.4, 26.2, -20.4, 32],
    // North corridor and the way in from Somerville House.
    [-20.4, -26.2, -19.1, -26.2], [-18.1, -26.2, -8.1, -26.2], [-7.1, -26.2, -5.1, -26.2], [-3.1, -30, -3.1, -26.2], [-5.1, -30, -3.1, -30], [-5.1, -36.9, -5.1, -26.2], [-0.5, -36.9, -0.5, -26.2],
    [-0.5, -26.2, 1, -26.2], [2.1, -26.2, 4, -26.2], [5, -26.2, 9, -26.2], [10, -26.2, 14.5, -26.2], [-17.8, -23.6, -8.2, -23.6], [-7.1, -23.6, -3.4, -23.6], [-0.4, -23.6, 14.5, -23.6],
    [-3.4, -23.6, -3.4, -22.4], [-3.4, -21.2, -3.4, -13.1], [-0.4, -23.6, -0.4, -19.7], [-0.4, -18.3, -0.4, -15.9], [-0.4, -14.8, -0.4, 4.8],
    [-17.6, -23.6, -17.6, -18.3], [-17.6, -16.9, -17.6, -13.1], [-17.6, -13.1, -3.4, -13.1, 0.15],
    // Round the atrium.
    [-13.5, -13.1, -13.5, -12], [-13.5, -10.9, -13.5, -10], [-8.95, -9.8, -8.35, -9.8, 0.5], [-8.95, -3.05, -8.35, -3.05, 0.5], [-17.5, -3.4, -17.5, 13.2, 0.8], [-17.4, 15.8, -17.4, 17.5, 0.5],
    [-0.4, 7.4, -0.4, 12], [-0.4, 13.5, -0.4, 24.1], [-17.4, 17.5, -3.2, 17.5, 0.4],
    // South corridor, the way in from Alumni Circle and the clinic's waiting room.
    [-17.3, 23.7, -11.9, 23.7], [-10.8, 23.7, -6.2, 23.7], [-5.2, 23.7, -3.2, 23.7], [-3.2, 17.5, -3.2, 23.7], [-17, 26.7, -15, 26.7], [-14, 26.7, -10.3, 26.7], [-9.3, 26.7, -8.1, 26.7], [-7.1, 26.7, -4.2, 26.7],
    [-4.2, 26.7, -4.2, 34.9], [-1.7, 26.7, -1.7, 32.2], [-1.7, 26.7, 0.6, 26.7], [-0.4, 24.1, 0.6, 24.1],
  ],
  blocks: [
    { kind: 'solid', ring: [[-16.7, 15.7], [-7.3, 15.7], [-7.3, 17.3], [-16.7, 17.3]], label: 'Living green wall' },
    { kind: 'stairs', ring: [[-7.6, -7.2], [-4.6, -5.2], [-5.6, -3.9], [-9.3, -4.9]], label: 'Stairs up' },
    { kind: 'lift', ring: [[-17.1, -9.9], [-13.5, -9.9], [-13.5, -6.1], [-17.1, -6.1]], label: 'Elevator' },
    { kind: 'room', ring: [[-0.2, 0.7], [5.6, 0.7], [5.6, 8.5], [-0.2, 8.5]], label: 'Breakout room' },
    { kind: 'washrooms', ring: [[-13.3, 17.8], [-8.3, 17.8], [-8.3, 23.5], [-10.8, 23.5], [-11.9, 23.5], [-11.9, 20.5], [-13.3, 20.5]], label: 'Washrooms' },
    { kind: 'washrooms', ring: [[1.1, -23.4], [8.1, -23.4], [8.1, -16.3], [1.1, -16.3]], label: 'Washrooms' },
    { kind: 'washrooms', ring: [[-27.1, -22.9], [-20.6, -22.9], [-20.6, -15.3], [-27.1, -15.3]], label: 'Change rooms' },
    { kind: 'washrooms', ring: [[-27.1, -9.6], [-20.6, -9.6], [-20.6, -2.9], [-27.1, -2.9]], label: 'Change rooms' },
    { kind: 'stairs', ring: [[-0.3, -33.8], [4.3, -33.8], [4.3, -31.6], [3.4, -31.6], [3.4, -26.4], [-0.3, -26.4]], label: 'Stairs' },
    { kind: 'stairs', ring: [[-28.3, -15], [-20.6, -15], [-20.6, -9.9], [-28.3, -9.9]], label: 'Stairs' },
    { kind: 'stairs', ring: [[-27.1, 20.4], [-20.6, 20.4], [-20.6, 23.6], [-27.1, 23.6]], label: 'Stairs' },
    { kind: 'stairs', ring: [[-20.2, 26.9], [-17.1, 26.9], [-17.1, 31.9], [-20.2, 31.9]] },
    { kind: 'stairs', ring: [[15.1, 28.1], [20.7, 28.1], [20.7, 31.2], [15.1, 31.2]] },
    { kind: 'room', ring: [[-17.3, -23.4], [-7.1, -23.4], [-7.1, -13.3], [-17.3, -13.3]], label: 'Fitness lab' },
    { kind: 'room', ring: [[-6.9, -23.4], [-3.6, -23.4], [-3.6, -13.3], [-6.9, -13.3]] },
    { kind: 'room', ring: [[-27.1, -2.7], [-20.6, -2.7], [-20.6, 10.2], [-27.1, 10.2]], label: 'Computer lab' },
    { kind: 'room', ring: [[-27.1, 10.4], [-20.6, 10.4], [-20.6, 20.2], [-27.1, 20.2], [-27.1, 15.9], [-28.4, 15.1], [-28.4, 12.1], [-27.1, 11.3]], label: 'Offices' },
    { kind: 'room', ring: [[-28.9, 23.8], [-20.6, 23.8], [-20.6, 31.4], [-28.9, 31.4]] },
    { kind: 'room', ring: [[-26.4, -29.9], [-20.6, -29.9], [-20.6, -23.1], [-26.4, -23.1]] },
    { kind: 'room', ring: [[-20.4, -33.9], [-8.6, -33.9], [-8.6, -36.8], [-5.3, -36.8], [-5.3, -26.4], [-20.4, -26.4]], label: 'Kinesiology labs' },
    { kind: 'room', ring: [[4.5, -33.9], [14.4, -33.9], [14.4, -26.4], [3.6, -26.4], [3.6, -31.4], [4.5, -31.4]], label: 'Kinesiology labs' },
    { kind: 'solid', ring: [[-5, -29.9], [-3.1, -29.9], [-3.1, -26.4], [-5, -26.4]] },
    { kind: 'solid', ring: [[-29.5, -23.1], [-27.3, -23.1], [-27.3, -16], [-29.5, -16]] },
    { kind: 'room', ring: [[-17.2, 17.8], [-13.5, 17.8], [-13.5, 20.6], [-12.1, 20.6], [-12.1, 23.5], [-17.2, 23.5]] },
    { kind: 'room', ring: [[-8.1, 17.8], [-3.4, 17.8], [-3.4, 23.5], [-8.1, 23.5]], label: 'Meeting room' },
    { kind: 'room', ring: [[-16.9, 26.9], [-8.7, 26.9], [-8.7, 32], [-16.9, 32]], label: 'Offices' },
    { kind: 'room', ring: [[-8.5, 26.9], [-4.4, 26.9], [-4.4, 34.8], [-8.5, 34.8]], label: 'Meeting room' },
    { kind: 'solid', ring: [[-1.5, 32.4], [-0.1, 32.4], [-0.1, 34.8], [-1.5, 34.8]] },
    { kind: 'desk', ring: [[9.3, 21], [14.7, 21], [14.7, 32], [9.3, 32]], label: 'Registration' },
    {
      kind: 'room',
      ring: [
        [-0.2, -15.9], [8.3, -15.9], [8.3, -23.4], [14.5, -23.4], [14.5, -16.4], [34.8, -16.4], [34.8, 16.9], [21.3, 16.9], [21.3, 27.7], [15.1, 27.7], [15.1, 20.6], [7.6, 20.6], [7.6, 19.4], [6, 19.4],
        [6, 23.2], [2, 23.2], [2, 19.4], [-0.2, 19.4], [-0.2, 13.7], [0.5, 13.7], [0.5, 11.9], [-0.2, 11.9], [-0.2, 8.7], [5.8, 8.7], [5.8, 0.5], [-0.2, 0.5],
      ],
      label: 'Health and Wellness clinic',
    },
  ],
  areas: [
    {
      id: 'wall-counter', name: 'Counter along the wooden wall', seating: 'bar', outlets: 'most', at: [-14.2, -2.3], note: 'Stools, with an outlet at each.',
      pieces: [['bar', -16.75, 0.2, -90, 5, 0.55, 6], ['bar', -16.75, 7.1, -90, 5, 0.55, 6]],
    },
    { id: 'middle-tables', name: 'Tables in the middle of the atrium', seating: 'tables', pieces: [...pair(-12.7, -0.6), round(-13.2, 2.9), ...pair(-8.7, 2.9), round(-4, 2.9), ...pair(-12.9, 6.4), round(-8.5, 6.4), ...pair(-4.2, 6.4)] },
    { id: 'stair-tables', name: 'Tables by the wooden stairs', seating: 'tables', pieces: [round(-3.2, -4.5), ...pair(-5.6, -0.6)] },
    { id: 'green-wall-tables', name: 'Tables by the green wall', seating: 'tables', pieces: [round(-13.2, 9.9), ...pair(-8.7, 9.9), ...pair(-4.2, 9.9), round(-13.2, 13.3), ...pair(-8.7, 13.3), round(-4, 13.3)] },
    { id: 'corner-seats', name: 'Small table and counter at the far end', seating: 'tables', draw: 'last', at: [-4.6, 15.6], pieces: [['table', -16.4, 11.8, 0, 0.8, 0.8, 2], ['bar', -6, 17, 180, 1.8, 0.55, 3]] },
    {
      id: 'armchairs', name: 'Armchairs behind the big screen', seating: 'lounge',
      pieces: [...row(4, 0, 1.05, ['armchair', -12.95, -9.4, -90, 0.8, 0.8, 1]), ['armchair', -10.6, -12.2, -90, 0.75, 0.75, 1], ['armchair', -8.9, -12.2, 90, 0.75, 0.75, 1], ['armchair', -7.4, -12.2, -90, 0.75, 0.75, 1], ['armchair', -5.7, -12.2, 90, 0.75, 0.75, 1]],
    },
  ],
  rooms: [],
  marks: [{ at: [-2.9, 33.4], label: 'South entrance' }, { at: [-2.8, -34.5], label: 'To Somerville House' }, { at: [4.4, 28.3], label: 'Waiting room' }],
  sources: SOURCES,
};

// Walls and rooms are from the design plans of 2018. The armchairs in the bays and the people working at the windows are in photos, the
// tables on the balcony only in the plan. Guessed: how many seats are at the windows.
const THIRD: FloorPlan = {
  floor: '3rd',
  basis: 'plan',
  outline: OUTLINE,
  walls: [
    // The west side of the corridor, with the doors.
    [-21, -30, -21, -25.6], [-21, -24.6, -21, -23.2], [-25.6, -15.5, -21, -15.5], [-21, -13.4, -21, -12.6], [-21, -11.5, -21, -7], [-21, -5.5, -21, 3], [-21, 4, -21, 11.5], [-21, 12.5, -21, 21], [-21, 22.2, -21, 26.9],
    // North corridor.
    [-21, -26.4, -20.1, -26.4], [-19.1, -26.4, -8.7, -26.4], [-8.7, -27.1, -1.6, -27.1], [-0.6, -26.4, 1, -26.4], [2.1, -26.4, 4.2, -26.4], [5.3, -26.4, 14.5, -26.4], [-17.6, -23.5, -3, -23.5], [-0.9, -23.8, 14.5, -23.8],
    [-17.6, -23.5, -17.6, -16], [-17.6, -14.9, -17.6, -13], [-17.6, -13, -3, -13, 0.15], [-3, -23.5, -3, -13],
    // The east side of the atrium: washrooms, meeting room and breakout rooms.
    [-0.9, -23.8, -0.9, -20.1], [-0.9, -18.6, -0.9, -12.5], [-0.9, -11.4, -0.9, -7.3], [-0.9, -7.3, 0.2, -7.3], [0.2, -7.3, 0.2, -5.6], [0.2, -4.4, 0.2, 1.9], [0.2, 3.1, 0.2, 7], [0.2, 8.2, 0.2, 14.4], [-0.8, 14.4, 0.2, 14.4],
    [-0.8, 14.4, -0.8, 24], [-0.8, 24, 1.5, 24], [5.5, 24, 7.6, 24],
    // The windows and bays over the atrium.
    [-17.2, -2.9, -17.2, 2.8, 0.3], [-17.2, 8, -17.2, 17.3, 0.3], [-17.2, -2.9, -13.9, -2.9, 0.15], [-13.9, -6.6, -13.9, -2.9, 0.2], [-13.9, -2.9, -8.9, -2.9, 0.15], [-17.2, 2.8, -15, 2.8, 0.15], [-15, 2.8, -15, 8, 0.15],
    [-17.2, 8, -15, 8, 0.15], [-17.2, 17.3, -8.1, 17.3, 0.4], [-8.1, 16.3, -2.9, 16.3, 0.15], [-2.9, 16.3, -2.9, 23.9],
    // South corridor.
    [-17.6, 24, -12.2, 24], [-11, 24, -2.9, 24], [-21, 26.9, -26, 26.9], [-26, 28.5, -22.5, 28.5], [-21.5, 28.5, -17.5, 28.5], [-17.5, 26.9, -17.5, 28.5], [-17.5, 26.9, -16, 26.9], [-15, 26.9, -12.6, 26.9], [-11.6, 26.9, -7.5, 26.9],
    [-6.5, 26.9, -3.5, 26.9], [-2.5, 26.9, 3, 26.9], [4, 26.9, 8, 26.9], [9, 26.9, 12.2, 26.9],
  ],
  blocks: [
    { kind: 'void', ring: [[-17, -2.8], [-8.8, -2.8], [-8.8, -4.9], [-5.6, -3.9], [-4.9, -1.2], [-4.2, 2.8], [-4.3, 3.6], [-5.9, 6.3], [-4.4, 7.2], [-2.9, 4.6], [-2.9, 16.2], [-8.2, 16.2], [-8.2, 17.1], [-17, 17.1], [-17, 8.1], [-14.9, 8.1], [-14.9, 2.7], [-17, 2.7]], label: 'Open to the 2nd floor' },
    { kind: 'void', ring: [[-8.8, -9.8], [-2.9, -9.8], [-2.9, -1.4], [-4.4, -5.4], [-7.8, -7.6], [-8.8, -5.2]] },
    { kind: 'stairs', ring: [[-7.8, -7.6], [-4.4, -5.4], [-3, -1.2], [-4.9, -1.2], [-5.6, -3.9], [-8.7, -4.9]], label: 'Stairs down' },
    { kind: 'stairs', ring: [[-4.3, 3.6], [-2.9, 4.6], [-4.4, 7.2], [-5.9, 6.3]], label: 'Stairs up' },
    { kind: 'lift', ring: [[-17.3, -10], [-14, -10], [-14, -6.7], [-17.3, -6.7]], label: 'Elevator' },
    { kind: 'stairs', ring: [[-25.4, -22.9], [-21.2, -22.9], [-21.2, -15.7], [-25.4, -15.7]] },
    { kind: 'stairs', ring: [[-28.4, -13.3], [-21.2, -13.3], [-21.2, -10.1], [-27.2, -10.1], [-28.4, -10.1]], label: 'Stairs' },
    { kind: 'stairs', ring: [[-0.4, -33.9], [3.2, -33.9], [3.2, -26.6], [-0.4, -26.6]], label: 'Stairs' },
    { kind: 'stairs', ring: [[-27.1, 20.5], [-21.2, 20.5], [-21.2, 26.7], [-28.9, 26.7], [-28.9, 23.6], [-27.1, 23.6]], label: 'Stairs' },
    { kind: 'stairs', ring: [[15.1, 28.1], [20.7, 28.1], [20.7, 31.2], [15.1, 31.2]] },
    { kind: 'washrooms', ring: [[0.6, -23.6], [7.4, -23.6], [7.4, -16.6], [0.6, -16.6]], label: 'Washrooms' },
    { kind: 'washrooms', ring: [[-12.2, 17.6], [-8.3, 17.6], [-8.3, 23.8], [-12.2, 23.8]], label: 'Washrooms' },
    { kind: 'room', ring: [[-0.7, -16.4], [7.4, -16.4], [7.4, -7.5], [-0.7, -7.5]], label: 'Meeting room' },
    { kind: 'room', ring: [[0.4, -7.1], [5.4, -7.1], [5.4, -2.3], [0.4, -2.3]], label: 'Breakout room' },
    { kind: 'solid', ring: [[5.6, -7.1], [7.4, -7.1], [7.4, -0.1], [0.4, -0.1], [0.4, -2.1], [5.6, -2.1]] },
    { kind: 'room', ring: [[0.4, 0.1], [7.4, 0.1], [7.4, 5], [0.4, 5]], label: 'Breakout room' },
    { kind: 'room', ring: [[0.4, 5.2], [7.4, 5.2], [7.4, 9.9], [0.4, 9.9]], label: 'Breakout room' },
    { kind: 'room', ring: [[0.4, 10.2], [7.4, 10.2], [7.4, 23.8], [-0.6, 23.8], [-0.6, 14.6], [0.4, 14.6]] },
    { kind: 'room', ring: [[-17.4, -23.3], [-3.2, -23.3], [-3.2, -13.2], [-17.4, -13.2]], label: 'Athletic injuries lab' },
    { kind: 'room', ring: [[-20.4, -33.9], [-8.6, -33.9], [-8.6, -36.8], [-0.6, -36.8], [-0.6, -27.3], [-8.9, -27.3], [-8.9, -26.6], [-20.4, -26.6]], label: 'Teaching lab' },
    { kind: 'room', ring: [[3.4, -33.9], [14.4, -33.9], [14.4, -26.6], [3.4, -26.6]], label: 'Kinesiology lab' },
    { kind: 'room', ring: [[-26.4, -29.9], [-21.2, -29.9], [-21.2, -23.4], [-26.4, -23.4]], label: 'Seminar room' },
    { kind: 'solid', ring: [[-29.4, -15.6], [-25.8, -15.6], [-25.8, -13.5], [-29.4, -13.5]] },
    { kind: 'room', ring: [[-27.1, -9.8], [-21.2, -9.8], [-21.2, 20.2], [-27.1, 20.2], [-27.1, 15.9], [-28.4, 15.1], [-28.4, 12.1], [-27.1, 11.3]], label: 'School of Kinesiology offices' },
    { kind: 'room', ring: [[-17.4, 17.6], [-12.4, 17.6], [-12.4, 23.8], [-17.4, 23.8]], label: 'Offices' },
    { kind: 'room', ring: [[-8, 16.5], [-3.1, 16.5], [-3.1, 23.8], [-8, 23.8]], label: 'Meeting room' },
    { kind: 'room', ring: [[-28.9, 27.1], [-26.2, 27.1], [-26.2, 28.7], [-17.3, 28.7], [-17.3, 27.1], [-14, 27.1], [-14, 31.9], [-20.2, 31.9], [-20.2, 31.4], [-28.9, 31.4]], label: 'Meeting rooms' },
    { kind: 'room', ring: [[-13.8, 27.1], [-9.1, 27.1], [-9.1, 31.9], [-13.8, 31.9]] },
    { kind: 'room', ring: [[-8.6, 27.1], [-0.6, 27.1], [-0.6, 34.8], [-8.6, 34.8]], label: 'Meeting rooms' },
    { kind: 'room', ring: [[-0.4, 27.1], [12.2, 27.1], [12.2, 32], [-0.4, 32]], label: 'Offices' },
    { kind: 'solid', ring: [[12.4, 29.3], [14.7, 29.3], [14.7, 32], [12.4, 32]] },
    { kind: 'void', ring: [[17.8, -9.4], [24.2, -9.4], [24.2, 9.9], [17.8, 9.9]], label: 'Courtyard' },
    { kind: 'room', ring: [[7.8, -23.6], [14.5, -23.6], [14.5, -16.4], [17.6, -16.4], [17.6, 16.9], [21.3, 16.9], [21.3, 27.7], [14.6, 27.7], [14.6, 24], [7.8, 24]], label: 'Health and Wellness offices' },
    { kind: 'room', ring: [[17.8, -16.4], [34.8, -16.4], [34.8, 16.9], [17.8, 16.9], [17.8, 10.1], [24.4, 10.1], [24.4, -9.6], [17.8, -9.6]] },
  ],
  areas: [
    {
      id: 'balcony', name: 'Balcony over the atrium', seating: 'tables', draw: 'first', at: [-11.4, -9.2],
      pieces: [
        ['table', -11.9, -8, 90, 2.4, 1.1, 6], ['armchair', -13, -5, -90, 0.75, 0.75, 1], ['armchair', -11.4, -5, 90, 0.75, 0.75, 1], ['armchair', -13, -3.8, -90, 0.75, 0.75, 1], ['armchair', -11.4, -3.8, 90, 0.75, 0.75, 1],
        ['armchair', -9.6, -5.6, 90, 0.75, 0.75, 1], ['armchair', -9.6, -4.6, 90, 0.75, 0.75, 1], ['armchair', -9.6, -3.6, 90, 0.75, 0.75, 1],
      ],
    },
    {
      id: 'elevator-bay', name: 'Green armchairs by the elevator', seating: 'lounge', window: true, at: [-15.6, -5.6], note: 'A bay of windows over the atrium, with small tables.',
      pieces: [['armchair', -16.4, -3.7, -90, 0.75, 0.75, 1], ['armchair', -14.6, -3.7, 90, 0.75, 0.75, 1], ['armchair', -14.6, -5, 90, 0.75, 0.75, 1]],
    },
    {
      id: 'middle-bay', name: 'Green armchairs in the window bay', seating: 'lounge', window: true, note: 'Hangs over the atrium, with small tables.',
      pieces: [['armchair', -16, 3.4, 0, 0.75, 0.75, 1], ['armchair', -16, 4.9, 180, 0.75, 0.75, 1], ['armchair', -16, 6, 0, 0.75, 0.75, 1], ['armchair', -16, 7.4, 180, 0.75, 0.75, 1]],
    },
    { id: 'window-seats', name: 'Hallway window seats over the atrium', seating: 'bar', window: true, at: [-19, 11.4], pieces: [['bar', -17.65, 0.4, 90, 2.4, 0.5, 3], ['bar', -17.65, 13.9, 90, 2.4, 0.5, 3]] },
  ],
  rooms: [],
  marks: [{ at: [-27.4, -19.3], label: 'Oxford Drive entrance' }],
  sources: SOURCES,
};

export const THAMES_HALL: BuildingPlans = { buildingId: 'thames-hall', frame: { x: 91.5, z: 106.8, turn: 9.9 }, floors: [SECOND, THIRD] };
