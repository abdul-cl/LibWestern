import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan, Piece, XY } from '@/lib/floors/types';

// The hall, its doors, the elevators and the stairs are from part of a public plan. Guessed: that this is the brick hall students write about,
// where the Reading Room is and how large, and how the furniture stands (its kinds are known).
const BASEMENT: FloorPlan = {
  floor: 'Basement',
  basis: 'sketch',
  outline: [
    [-25.7, 0.45], [-19.5, 0.45], [-19.5, -10.7], [-6.3, -10.7], [-6.3, -1.2], [13.7, -1.2], [13.7, 12.15], [-10.7, 12.15], [-12.3, 10.9], [-14.8, 13.3], [-14.8, 24], [-19.75, 24], [-19.75, 13.3],
    [-28, 13.3], [-28, 16.2], [-45.2, 16.2], [-45.2, 10.4], [-25.7, 10.4],
  ],
  walls: [[-19.5, 0.45, -19.5, 3.9], [-19.5, 3.9, -12.3, 10.9]],
  blocks: [
    { kind: 'room', ring: [[-19.3, -10.5], [-6.5, -10.5], [-6.5, 8.7], [-8.2, 12], [-10.9, 12], [-19.3, 3.7]], label: 'Classroom 1059' },
    { kind: 'lift', ring: [[-45, 13.8], [-39.9, 13.8], [-39.9, 16.05], [-45, 16.05]], label: 'Elevators' },
    { kind: 'stairs', ring: [[-35.3, 13.2], [-28.15, 13.2], [-28.15, 16.05], [-35.3, 16.05]], label: 'Stairs' },
  ],
  areas: [
    {
      id: 'brick-hall', name: 'Tables in the brick hall', seating: 'tables',
      pieces: [
        ...row(4, 0, 2.4, ['table', -24.65, 1.8, 90, 1.4, 0.8, 4]), ['table', -20.6, 1.8, 90, 1.4, 0.8, 4], ...row(4, 1.72, 1.67, ['table', -19.45, 5.55, 44.2, 1.4, 0.8, 4]),
        ...row(3, 0, 2.4, ['table', -15.85, 15.2, 90, 1.4, 0.8, 4]), ['table', -15.4, 22.5, 0, 0.8, 0.8, 2],
      ],
    },
    {
      id: 'reading-room', name: 'Reading Room 1051', seating: 'tables', outlets: 'most', window: true, onlyFor: 'Social Science undergraduates', note: 'Weekdays 7 AM to 7 PM. Its place on this floor is our guess.',
      room: [[-6.3, -1.2], [13.7, -1.2], [13.7, 12.15], [-6.3, 12.15]],
      pieces: [
        ...row(5, 3.2, 0, ['bar', -2.6, 11.7, 180, 2.8, 0.45, 4]), ...row(2, 7.8, 0, ['table', -1.6, 4.2, 0, 6, 1.2, 12], ['table', -1.6, 7.6, 0, 6, 1.2, 12]), ...row(16, 1.05, 0, ['desk', -5.5, -0.7, 0, 1, 0.65, 1]),
        ...row(4, 0, 2.5, ['armchair', 11.2, 1.8, -90, 0.8, 0.8, 1], ['armchair', 13, 1.8, 90, 0.8, 0.8, 1]), ...row(4, 0, 2.5, ['armchair', 11.2, 2.7, -90, 0.8, 0.8, 1], ['armchair', 13, 2.7, 90, 0.8, 0.8, 1]),
      ],
    },
  ],
  rooms: [],
  marks: [{ at: [-17.6, 23.5], label: 'To the UCC' }, { at: [-22.9, 12.6], label: 'Exit 8' }],
  sources: [
    { name: 'Facilities Management plan of level 1 round the way to the UCC, 2025', url: 'https://www.uwo.ca/ppd/uwosi/UCC%20-%20SSC%20Infrastructure%20Renewal%3B%20May%2020%20-%20Sept%2030%2C%202025.pdf' },
    { name: "The Reading Room's page", url: 'https://ssc.uwo.ca/undergraduate/Reading_Room.html' },
    { name: 'Western News on the Reading Room, 2016', url: 'https://news.westernu.ca/2016/11/reading-room-help-relieve-student-space-pressure/' },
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

// From part of a public plan: the lobby and the left end of the hall, which isn't numbered there (that it is 2050 is a guess by its size).
// The rest of the hall is drawn as the mirror image of that end, and its front with the tables from a photo.
const SECOND: FloorPlan = {
  floor: '2nd',
  basis: 'plan',
  outline: [
    [-43.5, -30.2], [-32.2, -30.2], [-32.2, -19.3], [-20.1, -19.3], [-20.1, -17.2], [-2.2, -17.2], [-2.2, -10.75], [5.1, -10.75], [5.1, 12.1], [-10.35, 12.1], [-19.5, 3], [-19.5, 0.3],
    [-25.5, 0.3], [-25.5, -9.9], [-31.8, -9.9], [-31.8, -12.2], [-36.3, -12.2], [-36.3, -17.1], [-43.5, -17.1],
  ],
  walls: [
    // The lobby's pillars.
    [-32.15, -17.5, -31.55, -17.5, 0.7], [-26.3, -17.5, -25.7, -17.5, 0.7], [-32.35, -14.2, -31.75, -14.2, 0.7], [-26.3, -14.2, -25.7, -14.2, 0.7],
    // The hall and the ramp up to it.
    [-17.65, -10.75, -17.65, 2.8], [-19.5, -9.2, -19.5, 0.3], [-1.6, -10.7, 5.05, -4.05],
  ],
  blocks: [
    { kind: 'lift', ring: [[-43.3, -30], [-37.95, -30], [-37.95, -26.7], [-43.3, -26.7]], label: 'Elevators' },
    { kind: 'solid', ring: [[-37.85, -30], [-36.4, -30], [-36.4, -26.7], [-37.85, -26.7]] },
    { kind: 'washrooms', ring: [[-43.3, -20.2], [-36.55, -20.2], [-36.55, -17.25], [-43.3, -17.25]], label: "Women's washroom" },
    { kind: 'stairs', ring: [[-25.3, -6.8], [-19.65, -6.8], [-19.65, 0.15], [-25.3, 0.15]], label: 'Stairs' },
    { kind: 'solid', ring: [[-19.4, -12.85], [-2.35, -12.85], [-2.35, -10.9], [-19.4, -10.9]] },
    { kind: 'solid', ring: [[-1.4, -10.6], [4.95, -10.6], [4.95, -4.25]] },
  ],
  areas: [
    { id: 'hall-tables', name: 'Tables at the front of SSC 2050', seating: 'lecture', room: HALL, at: [-1.6, -4.2], pieces: [6, 7, 8, 9, 10].flatMap((seats, i) => arcs(6.4 + i, 2, 43, seats, 0.5)) },
    {
      id: 'hall-rows', name: 'Rows of seats in SSC 2050', seating: 'lecture', room: HALL, at: [-8.6, 3.2],
      pieces: [
        ...[[8, 8], [8, 9], [9, 9], [9, 10], [10, 10], [10, 11], [11, 11], [11, 12]].flatMap(([side, middle], i) => [...arcs(13.2 + 0.92 * i, 0, 18.5, side), ...arcs(13.2 + 0.92 * i, 23.5, 43, middle)]),
        ...arcs(20.56, 13.4, 18.5, 3), ...arcs(20.56, 23.5, 43, 12), ...arcs(21.48, 23.5, 43, 13),
      ],
    },
  ],
  rooms: [],
  marks: [{ at: [-42.4, -21.6], label: 'To the parking lot' }, { at: [-28.9, -15.8], label: 'Lobby' }, { at: [0.4, -5.9], label: 'Front' }],
  sources: [
    { name: 'Facilities Management plan of level 2 round the lobby, 2025', url: 'https://www.uwo.ca/ppd/uwosi/UCC%20-%20SSC%20Infrastructure%20Renewal%3B%20May%2020%20-%20Sept%2030%2C%202025.pdf' },
    { name: "Conference Services' page on the hall, with a photo", url: 'https://cateringandconferences.uwo.ca/venues' },
  ],
};

export const SSC: BuildingPlans = { buildingId: 'ssc', frame: { x: 21.3, z: -170.3, turn: 10.3 }, floors: [BASEMENT, SECOND] };
