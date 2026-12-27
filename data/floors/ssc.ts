import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan, Piece, PlanBlock, XY } from '@/lib/floors/types';

/** Reading Room 1051 without the group rooms along its side. */
const READING_ROOM: XY[] = [[-6.2, -11.4], [9, -11.4], [9, 12.15], [-6.2, 12.15], [-6.2, 6.9], [-2, 6.9], [-2, -7.7], [-6.2, -7.7]];

const RENEWAL = 'https://www.uwo.ca/ppd/uwosi/UCC%20-%20SSC%20Infrastructure%20Renewal%3B%20May%2020%20-%20Sept%2030%2C%202025.pdf';
const STUDY_LIST = { name: "The Registrar's list of study spaces, November 2021", url: 'https://web.archive.org/web/20211112232511/https://registrar.uwo.ca/features/study_spaces/index.html' };
const TOUR = { name: "Western's virtual tour", url: 'https://virtualtour.uwo.ca/uwo/home/featured-tours/' };

// The west end is from part of a public plan. The main stairs are where a tour picture puts them, one floor up. The rest is our guess:
// the Reading Room (its inside is from tour pictures), Cafe Social beside it, rooms 1014A and 1014B, and which tables stand where.
const BASEMENT: FloorPlan = {
  floor: 'Basement',
  basis: 'sketch',
  outline: [
    [-25.7, -17.2], [30, -17.2], [30, 4.6], [28.7, 4.6], [28.7, 9.3], [19.3, 9.3], [19.3, 4.6], [13.7, 4.6], [13.7, 12.15], [-10.7, 12.15], [-12.3, 10.9], [-14.8, 13.3], [-14.8, 24], [-19.75, 24], [-19.75, 13.3],
    [-28, 13.3], [-28, 16.2], [-45.2, 16.2], [-45.2, 10.4], [-25.7, 10.4],
  ],
  walls: [
    // The brick hall: its doors to the north, and Classroom 1059.
    [-25.7, 0.45, -23.6, 0.45], [-21.5, 0.45, -19.5, 0.45], [-19.5, -10.7, -19.5, 3.9], [-19.5, 3.9, -12.3, 10.9], [-19.5, -10.7, -6.3, -10.7],
    // The Reading Room, with its doors in the middle of the north wall.
    [-6.3, -11.5, 1.1, -11.5], [3.5, -11.5, 9.05, -11.5], [-6.3, -11.5, -6.3, 12.15], [9.05, -11.5, 9.05, 12.15],
    // Its group rooms, each with a sliding door.
    [-6.3, -7.6, -2.1, -7.6, 0.12], [-6.3, -4, -2.1, -4, 0.12], [-6.3, -0.4, -2.1, -0.4, 0.12], [-6.3, 3.2, -2.1, 3.2, 0.12], [-6.3, 6.8, -2.1, 6.8, 0.12],
    [-2.1, -7.6, -2.1, -5.2, 0.12], [-2.1, -4, -2.1, -1.6, 0.12], [-2.1, -0.4, -2.1, 2, 0.12], [-2.1, 3.2, -2.1, 5.6, 0.12],
    // Rooms 1014A and 1014B.
    [20.6, 4.6, 25.2, 4.6, 0.15], [26.5, 4.6, 28.7, 4.6, 0.15], [24, 4.6, 24, 9.3, 0.15],
  ],
  blocks: [
    { kind: 'room', ring: [[-19.3, -10.5], [-6.5, -10.5], [-6.5, 8.7], [-8.2, 12], [-10.9, 12], [-19.3, 3.7]], label: 'Classroom 1059' },
    { kind: 'lift', ring: [[-45, 13.8], [-39.9, 13.8], [-39.9, 16.05], [-45, 16.05]], label: 'Elevators' },
    { kind: 'stairs', ring: [[-35.3, 13.2], [-28.15, 13.2], [-28.15, 16.05], [-35.3, 16.05]], label: 'Stairs' },
    { kind: 'stairs', ring: [[-25.5, -6.8], [-23.8, -6.8], [-23.8, 0.2], [-25.5, 0.2]] },
    { kind: 'stairs', ring: [[12.5, -13], [24, -13], [24, -4], [12.5, -4]], label: 'Main stairs' },
    { kind: 'room', ring: [[6.4, -11.35], [8.9, -11.35], [8.9, -4.8], [6.4, -4.8]], label: "Students' council" },
    { kind: 'cafe', ring: [[9.2, 4.7], [13.6, 4.7], [13.6, 12], [9.2, 12]], label: 'Cafe Social' },
  ],
  areas: [
    {
      id: 'brick-hall', name: 'Tables in the brick hall', seating: 'tables', spot: 'ssc-basement', at: [-21.6, 7.4],
      pieces: [...row(4, 1.72, 1.67, ['table', -19.45, 5.55, 44.2, 1.4, 0.8, 4]), ...row(2, 0, 2.4, ['table', -15.85, 16.2, 90, 1.4, 0.8, 4]), ['table', -15.4, 21, 0, 0.8, 0.8, 2]],
    },
    { id: 'cafe-tables', name: 'Fixed tables by Cafe Social', seating: 'tables', spot: 'ssc-basement', pieces: row(2, 2.5, 0, ['table', 15, 0.6, 0, 1.4, 0.8, 4], ['table', 15, 3.2, 0, 1.4, 0.8, 4]) },
    { id: 'stairs-booths', name: 'Booths by the main stairs', seating: 'booths', spot: 'ssc-basement', at: [25.8, -5.6], pieces: row(2, 0, 2.2, ['booth', 28.8, -9.6, 90, 1.2, 1.8, 4]) },
    {
      id: 'reading-tables', name: 'Long tables in Reading Room 1051', seating: 'tables', outlets: 'most', spot: 'ssc-reading-room', room: READING_ROOM, at: [2.6, -4.2], note: 'Where this room is on the floor is our guess',
      pieces: row(4, 0, 3.6, ['table', 0, -5.6, 90, 3, 1.2, 8], ['table', 4.6, -5.6, 90, 3, 1.2, 8]),
    },
    { id: 'reading-booths', name: 'Reading Room booths', seating: 'booths', spot: 'ssc-reading-room', room: READING_ROOM, at: [-3.6, -9.6], pieces: row(3, 1.6, 0, ['booth', -5.3, -9.6, 0, 1.2, 1.8, 4]) },
    { id: 'reading-carrels', name: 'Reading Room carrels', seating: 'carrels', spot: 'ssc-reading-room', room: READING_ROOM, at: [-4.2, 9], pieces: row(3, 1.1, 0, ['desk', -5.3, 8.65, 180, 1, 0.65, 1], ['desk', -5.3, 9.35, 0, 1, 0.65, 1]) },
    { id: 'reading-window', name: 'Reading Room window counter', seating: 'bar', window: true, spot: 'ssc-reading-room', room: READING_ROOM, at: [3.8, 11], pieces: [['bar', 3.8, 11.7, 180, 8, 0.45, 10]] },
    { id: 'reading-armchairs', name: 'Reading Room armchairs', seating: 'lounge', spot: 'ssc-reading-room', room: READING_ROOM, at: [6.4, 2.9], pieces: row(8, 0, 1.35, ['armchair', 8.35, -3.6, 90, 0.8, 0.8, 1]) },
    {
      id: 'rooms-1051', name: 'Group rooms 1051A to 1051D', seating: 'tables', spot: 'ssc-group-rooms', room: [[-6.2, -7.6], [-2.1, -7.6], [-2.1, 6.8], [-6.2, 6.8]], note: 'Inside the Reading Room',
      pieces: row(4, 0, 3.6, ['table', -4.2, -5.8, 0, 2.6, 1.1, 7]),
    },
    {
      id: 'rooms-1014', name: 'Group rooms 1014A and 1014B', seating: 'tables', spot: 'ssc-group-rooms-1014', room: [[19.3, 4.6], [28.7, 4.6], [28.7, 9.3], [19.3, 9.3]], note: 'Where they are on this floor is our guess',
      pieces: row(2, 4.7, 0, ['table', 21.65, 7.1, 0, 2.8, 1.2, 8]),
    },
  ],
  rooms: [],
  marks: [{ at: [-17.6, 23.5], label: 'To the UCC' }, { at: [-22.9, 12.6], label: 'Exit 8' }],
  sources: [
    { name: 'Facilities Management plan of level 1 round the way to the UCC, 2025', url: RENEWAL },
    { name: "The Reading Room's page", url: 'https://ssc.uwo.ca/undergraduate/Reading_Room.html' },
    { name: 'Western News on the Reading Room, 2016', url: 'https://news.westernu.ca/2016/11/reading-room-help-relieve-student-space-pressure/' },
    { name: 'The rooms that can be booked', url: 'https://calendar.lib.uwo.ca/reserve/socialscience' },
    { name: 'Hospitality Services on Cafe Social, with a photo', url: 'https://food.uwo.ca/cafe-social' },
    TOUR, STUDY_LIST,
    { name: "Ivey students' guide to study spots, 2026", url: 'https://www.ivey.uwo.ca/hba/blog/2026/03/where-western-works-the-best-study-spots-on-campus/' },
  ],
};

/** The point the curved rows of SSC 2050 bend round, at its front. */
const FRONT: XY = [3.5, -9.15];

/** Part of a curved row: how far it is from there, between which angles (0 is straight to the left, 90 straight down), and its seats. */
function arc(distance: number, from: number, to: number, seats: number, depth = 0.4): Piece[] {
  const round = (n: number) => Math.round(n * 100) / 100;
  const length = (distance * (to - from) * Math.PI) / 360;
  return [0.25, 0.75].map((part, i): Piece => {
    const turn = from + (to - from) * part;
    const a = (turn * Math.PI) / 180;
    return ['bar', round(FRONT[0] - distance * Math.cos(a)), round(FRONT[1] + distance * Math.sin(a)), 90 - turn, round(length - 0.1), depth, i ? Math.floor(seats / 2) : Math.ceil(seats / 2)];
  });
}

/** A row and its mirror image on the other side of the middle aisle. */
const arcs = (distance: number, from: number, to: number, seats: number, depth?: number): Piece[] =>
  [...arc(distance, from, to, seats, depth), ...arc(distance, 90 - to, 90 - from, seats, depth)];

const HALL: XY[] = [[-17.65, -10.75], [5.1, -10.75], [5.1, 12.1], [-10.35, 12.1], [-19.1, 3.4], [-17.65, 2.8]];

// The west lobby and the left end of the hall are from part of a public plan, the rest of the hall from a photo. The main entrance, the desk,
// the main stairs and the lounge are measured from a tour picture. Guessed: that the hall is 2050 (by its size), and where the booths stand.
const SECOND: FloorPlan = {
  floor: '2nd',
  basis: 'plan',
  outline: [
    [-43.5, -30.2], [-32.2, -30.2], [-32.2, -19.3], [-20.1, -19.3], [-20.1, -17.2], [-2.2, -17.2], [-2.2, -27], [12, -27], [12, -24.5], [31, -24.5], [31, -13.4], [41, -13.4], [41, -8.7], [31.6, -8.7], [31.6, 4], [10.3, 4], [10.3, -12.2], [5.1, -12.2], [5.1, 12.1], [-10.35, 12.1], [-19.5, 3], [-19.5, 0.3],
    [-25.5, 0.3], [-25.5, -9.9], [-31.8, -9.9], [-31.8, -12.2], [-36.3, -12.2], [-36.3, -17.1], [-43.5, -17.1],
  ],
  walls: [
    // The lobby's pillars.
    [-32.15, -17.5, -31.55, -17.5, 0.7], [-26.3, -17.5, -25.7, -17.5, 0.7], [-32.35, -14.2, -31.75, -14.2, 0.7], [-26.3, -14.2, -25.7, -14.2, 0.7],
    // The hall and the ramp up to it.
    [-17.65, -10.75, -17.65, 2.8], [-19.5, -9.2, -19.5, 0.3], [-1.6, -10.7, 5.05, -4.05], [-2.2, -10.75, 5.1, -10.75],
    // The orange columns of the lounge.
    [0.6, -19.5, 1.4, -19.5, 0.8], [4.8, -19.5, 5.6, -19.5, 0.8], [9, -19.5, 9.8, -19.5, 0.8],
  ],
  blocks: [
    { kind: 'lift', ring: [[-43.3, -30], [-37.95, -30], [-37.95, -26.7], [-43.3, -26.7]], label: 'Elevators' },
    { kind: 'solid', ring: [[-37.85, -30], [-36.4, -30], [-36.4, -26.7], [-37.85, -26.7]] },
    { kind: 'washrooms', ring: [[-43.3, -20.2], [-36.55, -20.2], [-36.55, -17.25], [-43.3, -17.25]], label: "Women's washroom" },
    { kind: 'stairs', ring: [[-25.3, -6.8], [-19.65, -6.8], [-19.65, 0.15], [-25.3, 0.15]], label: 'Stairs' },
    { kind: 'stairs', ring: [[13.5, -13], [24, -13], [24, -10.6], [13.5, -10.6]], label: 'Down' },
    { kind: 'stairs', ring: [[13.5, -6.4], [24, -6.4], [24, -4], [13.5, -4]], label: 'Up' },
    { kind: 'void', ring: [[12.5, -13], [13.5, -13], [13.5, -10.6], [24, -10.6], [24, -6.4], [13.5, -6.4], [13.5, -4], [12.5, -4]], label: 'Main stairs' },
    { kind: 'desk', ring: [[28.3, -6.6], [29.2, -6.6], [29.2, -3], [28.3, -3]], label: 'Welcome desk' },
    { kind: 'room', ring: [[12.1, -24.4], [30.9, -24.4], [30.9, -13.5], [28.6, -13.9], [22.6, -19.5], [12.1, -19.5]], label: 'Academic Counselling' },
    { kind: 'solid', ring: [[-19.4, -12.85], [-2.35, -12.85], [-2.35, -10.9], [-19.4, -10.9]] },
    { kind: 'solid', ring: [[-1.4, -10.6], [4.95, -10.6], [4.95, -4.25]] },
  ],
  areas: [
    {
      id: 'lounge', name: 'Lounge by the orange columns', seating: 'lounge', spot: 'ssc-2nd', at: [4.9, -22.6],
      pieces: [
        // Two benches between the columns, and armchairs behind them.
        ['sofa', 3.1, -19.6, 180, 3, 0.6, 4], ['sofa', 7.3, -19.6, 180, 3, 0.6, 4],
        ...row(2, 5.2, 0, ['armchair', 1.2, -23, -90, 0.8, 0.8, 1], ['armchair', 1.2, -24.1, -90, 0.8, 0.8, 1], ['armchair', 3.4, -23, 90, 0.8, 0.8, 1], ['armchair', 3.4, -24.1, 90, 0.8, 0.8, 1]),
        ['armchair', 10.9, -23, 90, 0.8, 0.8, 1], ['armchair', 10.9, -24.1, 90, 0.8, 0.8, 1],
      ],
    },
    { id: 'stairs-booths', name: 'Booths by the main stairs', seating: 'booths', spot: 'ssc-2nd', pieces: row(3, 2.1, 0, ['booth', 12.2, 2.9, 0, 1.2, 1.8, 4]) },
    { id: 'hall-tables', name: 'Tables at the front of SSC 2050', seating: 'lecture', spot: 'ssc-lecture-halls', room: HALL, at: [-1.6, -4.2], pieces: [6, 7, 8, 9, 10].flatMap((seats, i) => arcs(6.4 + i, 2, 43, seats, 0.5)) },
    {
      id: 'hall-rows', name: 'Rows of seats in SSC 2050', seating: 'lecture', spot: 'ssc-lecture-halls', room: HALL, at: [-8.6, 3.2],
      pieces: [
        ...[[8, 8], [8, 9], [9, 9], [9, 10], [10, 10], [10, 11], [11, 11], [11, 12]].flatMap(([side, middle], i) => [...arcs(13.2 + 0.92 * i, 0, 18.5, side), ...arcs(13.2 + 0.92 * i, 23.5, 43, middle)]),
        ...arcs(20.56, 13.4, 18.5, 3), ...arcs(20.56, 23.5, 43, 12), ...arcs(21.48, 23.5, 43, 13),
      ],
    },
  ],
  rooms: [],
  marks: [{ at: [-42.4, -21.6], label: 'To the parking lot' }, { at: [-28.9, -15.8], label: 'Lobby' }, { at: [39.4, -11], label: 'Main entrance' }, { at: [0.4, -5.9], label: 'Front' }],
  sources: [
    { name: 'Facilities Management plan of level 2 round the lobby, 2025', url: RENEWAL },
    { name: "Conference Services' page on the hall, with a photo", url: 'https://cateringandconferences.uwo.ca/venues' },
    TOUR, STUDY_LIST,
  ],
};

/** The 3rd and 4th floor as far as they are known: the elevators to the west, a hallway, and the main stairs under the skylight. */
const UPPER: PlanBlock[] = [
  { kind: 'lift', ring: [[-43.3, -30], [-37.95, -30], [-37.95, -26.7], [-43.3, -26.7]], label: 'Elevators' },
  { kind: 'stairs', ring: [[13.5, -6.4], [24, -6.4], [24, -4], [13.5, -4]], label: 'Main stairs' },
  { kind: 'void', ring: [[12.5, -13], [24, -13], [24, -6.4], [13.5, -6.4], [13.5, -4], [12.5, -4]], label: 'Open to the floors below' },
];

// The stairs and the opening beside them are where they are one floor down; that there are booths round them is from a list of 2021.
// Not published: where the four rooms are (drawn by their numbers near the west elevators), and the way there.
const THIRD: FloorPlan = {
  floor: '3rd',
  basis: 'sketch',
  outline: [[-43.5, -30.2], [-32.2, -30.2], [-32.2, -25.2], [-12.6, -25.2], [-12.6, -19.6], [30.5, -19.6], [30.5, 4], [9.6, 4], [9.6, -16.2], [-43.5, -16.2]],
  walls: [
    [-32.2, -25.2, -32.2, -19.6], [-31, -19.6, -27.3, -19.6, 0.15], [-26.1, -19.6, -22.4, -19.6, 0.15], [-21.2, -19.6, -17.5, -19.6, 0.15], [-16.3, -19.6, -12.6, -19.6, 0.15],
    [-27.3, -25.2, -27.3, -19.6, 0.15], [-22.4, -25.2, -22.4, -19.6, 0.15], [-17.5, -25.2, -17.5, -19.6, 0.15],
  ],
  blocks: UPPER,
  areas: [
    { id: 'stairs-booths', name: 'Booths round the main stairs', seating: 'booths', spot: 'ssc-3rd', pieces: row(4, 3, 0, ['booth', 13.8, 2.9, 0, 1.2, 1.8, 4]) },
    {
      id: 'anthropology-rooms', name: 'Rooms 3207C, 3219, 3220 and 3221', seating: 'tables', spot: 'ssc-anthropology', room: [[-32.2, -25.2], [-12.6, -25.2], [-12.6, -19.6], [-32.2, -19.6]], note: 'Where they are on this floor is our guess',
      pieces: row(4, 4.9, 0, ['table', -29.75, -22.5, 0, 2.8, 1.2, 8]),
    },
  ],
  rooms: [],
  sources: [{ name: 'The rooms that can be booked', url: 'https://calendar.lib.uwo.ca/reserve/anthropology' }, TOUR, STUDY_LIST],
};

// The stairs and the opening beside them are where they are two floors down. Nothing else of this floor is published:
// where the three rooms are, and the hallway to the elevators, are guesses.
const FOURTH: FloorPlan = {
  floor: '4th',
  basis: 'sketch',
  outline: [[-43.5, -30.2], [-32.2, -30.2], [-32.2, -19.6], [11.6, -19.6], [11.6, -24.6], [25.4, -24.6], [25.4, -19.6], [30.5, -19.6], [30.5, 4], [9.6, 4], [9.6, -16.2], [-43.5, -16.2]],
  walls: [
    [12.8, -19.6, 16.2, -19.6, 0.15], [17.4, -19.6, 20.8, -19.6, 0.15], [22, -19.6, 25.4, -19.6, 0.15], [16.2, -24.6, 16.2, -19.6, 0.15], [20.8, -24.6, 20.8, -19.6, 0.15],
  ],
  blocks: UPPER,
  areas: [
    {
      id: 'grad-rooms', name: 'Rooms 4095, 4096 and 4097', seating: 'tables', spot: 'ssc-grad-rooms', room: [[11.6, -24.6], [25.4, -24.6], [25.4, -19.6], [11.6, -19.6]], note: 'Where they are on this floor is our guess',
      pieces: row(3, 4.6, 0, ['table', 13.9, -22.2, 0, 2.2, 1.1, 6]),
    },
  ],
  rooms: [],
  sources: [{ name: "Social Science's page on the graduate study rooms", url: 'https://ssc.uwo.ca/graduate/study_rooms.html' }, TOUR],
};

export const SSC: BuildingPlans = { buildingId: 'ssc', frame: { x: 21.3, z: -170.3, turn: 10.3 }, floors: [BASEMENT, SECOND, THIRD, FOURTH] };
