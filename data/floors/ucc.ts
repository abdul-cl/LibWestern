import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan, Piece, PlanBlock } from '@/lib/floors/types';

/** Four armchairs round a small table. */
const group = (x: number, y: number): Piece[] => [
  ['armchair', x - 1.05, y, -90, 0.8, 0.8, 1], ['armchair', x + 1.05, y, 90, 0.8, 0.8, 1], ['armchair', x, y - 1.05, 0, 0.8, 0.8, 1], ['armchair', x, y + 1.05, 180, 0.8, 0.8, 1],
];

/** A high wooden table with stools on both sides. */
const highTable = (x: number, y: number): Piece[] => [['bar', x, y - 0.25, 180, 2.8, 0.5, 4], ['bar', x, y + 0.25, 0, 2.8, 0.5, 4]];

/** Tables for four at every pair of these places. */
const tables = (xs: number[], ys: number[]): Piece[] => ys.flatMap(y => xs.map((x): Piece => ['table', x, y, 0, 1.8, 1, 4]));

/** The elevators beside Mustang Lounge. */
const ELEVATORS: PlanBlock = { kind: 'lift', ring: [[-0.9, -18], [4.4, -18], [4.4, -14], [1.6, -14], [1.6, -8.7], [-0.9, -8.7]], label: 'Elevators' };

// Two USC plans put together. How they lie to each other isn't published: they are placed by the outer walls and a 1998 plan of the
// floor below, and the grey part between them is unknown. In Mustang Lounge the kinds of furniture are from a photo, the places a guess.
const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'plan',
  outline: [
    // Mustang Lounge, West and East.
    [-56.05, -21.65], [-20.6, -21.65], [-20.6, -24.7], [-13.1, -24.7], [-13.1, -21.65], [4.6, -21.65],
    // The atrium.
    [4.6, -10.55], [26.2, -10.55], [26.2, -11.6], [29.4, -11.6], [29.4, -14.45], [32.8, -14.45], [32.8, -13.15], [34.3, -11.65], [47.35, -11.65], [49.1, -13.35], [49.1, -18.1],
    [49.9, -18.85], [52.9, -15.9], [52.9, -14.4], [62.6, -14.4], [62.6, -8.45], [49.1, 5.15], [31, 5.15], [31, 3], [26.05, 3], [26.05, 2],
    [-12.8, 2], [-12.8, 0.2], [-14.4, 0.2], [-14.4, -4.1], [-31.1, -4.1], [-31.1, 0.2], [-56.05, 0.2],
  ],
  walls: [
    // The stage.
    [-54.2, -7.35, -54.2, -3.2], [-54.2, -3.2, -49.7, -3.2], [-49.7, -8.5, -49.7, -3.2], [-55.9, -19.25, -49.7, -19.25], [-49.7, -19.25, -49.7, -17.4],
    // Between Mustang Lounge West and East, and between the lounge and the elevators, with their double doors.
    [-21.7, -19.6, -21.7, -16.4], [-22.6, -16.4, -20.9, -16.4, 0.75], [-22.6, -7.4, -20.9, -7.4, 0.75], [-21.7, -7.4, -21.7, -5.9], [-4.7, -21.6, -4.7, -14.9], [-4.7, -11, -4.7, 1.9],
    // Pillars in the lounge.
    [-13.4, -16.85, -12.8, -16.85, 0.65], [-13.4, -7, -12.8, -7, 0.65],
    // The atrium's south side, its pillars, and the glass porch at the main doors.
    [19.85, 0.55, 26.6, 0.55], [31.1, 1.75, 32.3, 1.75], [36.5, 2.9, 38.75, 5.1], [47.25, 0.55, 47.25, 5.1], [47.25, 0.55, 50.2, 0.55], [50.2, 0.55, 50.85, 1.25],
    [28.2, 1.2, 28.8, 1.2, 0.6], [41.2, 1.2, 41.8, 1.2, 0.6], [45.7, 1.2, 46.6, 1.2, 0.6], [53, -10.9, 53.6, -10.9, 0.6], [60.5, -10.9, 61.1, -10.9, 0.6],
    [55.85, -1.65, 55.1, -3.1, 0.12], [55, -4.9, 56.3, -7, 0.12], [56.3, -7, 58.3, -8, 0.12], [60, -7.9, 61.4, -7.3, 0.12],
  ],
  blocks: [
    { kind: 'room', ring: [[-55.8, -21.4], [-21.9, -21.4], [-21.9, -4.35], [-31.35, -4.35], [-31.35, -0.05], [-55.8, -0.05]], label: 'Mustang Lounge West (event hall)' },
    ELEVATORS,
    { kind: 'solid', ring: [[4.7, -10.4], [19.7, -10.4], [19.7, 0.7], [25.9, 0.7], [25.9, 1.85], [-0.9, 1.85], [-0.9, -8.6], [4.7, -8.6]] },
    { kind: 'stairs', ring: [[20.4, -10.2], [25.8, -10.2], [25.8, -2.5], [20.4, -2.5]], label: 'Stairs' },
    { kind: 'stairs', ring: [[28.55, -10.1], [29.45, -10.1], [29.45, -2.1], [26.6, -2.1], [26.6, -3], [28.55, -3]] },
    { kind: 'cafe', ring: [[32.35, 0.8], [37.5, 0.8], [37.5, 1.9], [36.4, 3], [38.4, 5], [31.2, 5], [31.2, 1.9], [32.35, 1.9]], label: 'Starbucks' },
    { kind: 'solid', ring: [[47.4, 0.7], [50.15, 0.7], [50.8, 1.35], [52.7, 1.35], [49, 5], [47.4, 5]] },
  ],
  areas: [
    { id: 'round-tables', name: 'Round tables in Mustang Lounge', seating: 'tables', pieces: [-20, -17, -14, -10, -7].flatMap(y => [-19.9, -16.8, -13.1, -10.1].filter(x => x !== -13.1 || (y !== -17 && y !== -7)).map((x): Piece => ['round', x, y, 0, 1.3, 1.3, 5])) },
    { id: 'high-tables', name: 'High tables in Mustang Lounge', seating: 'bar', pieces: [-20.1, -17.3, -9.2, -6.4, -3.6].flatMap(y => highTable(-6.5, y)) },
    {
      id: 'lounge-chairs', name: 'Lounge chairs in Mustang Lounge', seating: 'lounge', at: [-11.2, -1.6],
      pieces: [...[group(-18.8, -23), group(-15, -23), group(-12.7, -1.6), group(-9.7, -1.6)].flat(), ...row(4, 1.15, 0, ['armchair', -18.8, -4.7, 180, 0.8, 0.8, 1])],
    },
    {
      id: 'atrium-bench', name: 'Bench beside Starbucks', seating: 'bench', note: 'The tables in the middle of the atrium are for clubs and vendors.',
      pieces: [...row(3, 2.1, 0, ['sofa', 40.4, 4.7, 180, 2.05, 0.65, 3]), ['sofa', 46.4, 4.7, 180, 1.4, 0.65, 3], ...row(3, 2.1, 0, ['sofa', 40.4, 4, 180, 2.05, 0.65, 3]), ['sofa', 46.6, 4, 180, 1.8, 0.65, 4]],
    },
  ],
  rooms: [],
  marks: [{ at: [58.6, -5], label: 'Main doors' }, { at: [-52.4, -13], label: 'Stage' }],
  sources: [
    { name: "The USC's plan of the atrium, 2022", url: 'https://westernusc.ca/services/reservations/spaces/atrium-lowerlevel-concretebeach/' },
    { name: "The USC's plan of Mustang Lounge, 2022", url: 'https://westernusc.ca/services/reservations/spaces/mustang-lounge/' },
    { name: 'Facilities Management plan of the lower level, 1998', url: 'https://www.uwo.ca/ppd/uwosi/UCC%20Fan%20104%20Shutdown%20May%207%202014%20PDF.pdf' },
    { name: "Photo in Western's Thrive blog, 2025", url: 'https://www.uwo.ca/se/thrive/blog/2025/hidden-campus-gems.html' },
  ],
};

// No plan is published. The opening over Mustang Lounge, the balcony at its end and the counters along the railing are from photos.
// Guessed: where the Fireplace Lounge and Club Space 260 are, how large they are, and how the other furniture stands.
const SECOND: FloorPlan = {
  floor: '2nd',
  basis: 'sketch',
  outline: [[-49.9, -21.65], [4.6, -21.65], [4.6, 2], [-31.2, 2], [-31.2, -4.1], [-49.9, -4.1]],
  walls: [],
  blocks: [
    { kind: 'void', ring: [[-49.6, -21.35], [-22.6, -21.35], [-22.6, -4.4], [-49.6, -4.4]], label: 'Open to Mustang Lounge West' },
    ELEVATORS,
    { kind: 'solid', ring: [[-0.9, -8.6], [4.45, -8.6], [4.45, 1.85], [-0.9, 1.85]] },
  ],
  areas: [
    { id: 'balcony-counter', name: 'Counter along the balcony railing', seating: 'bar', at: [-20.2, -12.4], pieces: row(3, 0, 5, ['bar', -22.1, -17.4, -90, 2.8, 0.45, 4]) },
    { id: 'balcony-tables', name: 'Tables on the balcony', seating: 'tables', pieces: tables([-15.6, -10.4], [-17.8, -13]) },
    {
      id: 'fireplace', name: 'Fireplace Lounge', seating: 'lounge', outlets: 'most',
      pieces: [['bar', -29.4, -3.8, 0, 2.1, 0.45, 3], ['sofa', -25.2, -2.2, 0, 2.1, 0.85, 3], ['sofa', -25.2, 1.4, 180, 2.1, 0.85, 3], ['sofa', -28.6, 1.4, 180, 2.1, 0.85, 3]],
    },
    {
      id: 'club-space', name: 'Club Space 260', seating: 'tables', note: 'Open to anyone by day, unless it is booked.',
      room: [[-15.4, -8.8], [-4.8, -8.8], [-4.8, 1.85], [-15.4, 1.85]], pieces: tables([-13.8, -11.4, -9, -6.6], [-6.8, -3.5, -0.2]).slice(0, 10),
    },
  ],
  rooms: [],
  sources: [
    { name: "Photos on the USC's Mustang Lounge page", url: 'https://westernusc.ca/services/reservations/spaces/mustang-lounge/' },
    { name: "The USC's page on Club Space 260", url: 'https://westernusc.ca/services/reservations/spaces/club-space-260/' },
    { name: "Western's Thrive blog on the Fireplace Lounge, 2021", url: 'https://www.uwo.ca/se/thrive/blog/2021/9_underrated_spots_on_campus_.html' },
    { name: "Western's Thrive blog on the top floor of Mustang Lounge, 2025", url: 'https://www.uwo.ca/se/thrive/blog/2025/hidden-campus-gems.html' },
    { name: 'Student guide to hidden study spots (Her Campus Western)', url: 'https://www.hercampus.com/school/western/hidden-study-spots/' },
  ],
};

// No plan is published. The opening over the atrium is from a photo, the stairs and the elevator from a 1998 plan of the lower level.
// Students describe the booths, tables and cubicles; where on the floor they are, and how many, is a guess.
const THIRD: FloorPlan = {
  floor: '3rd',
  basis: 'sketch',
  outline: [[19.9, -31.6], [38.5, -31.8], [39.9, -33.1], [54.3, -33.1], [54.3, -30.8], [62.4, -30.7], [62.65, -8.65], [51, 3.2], [19.9, 3.2]],
  walls: [],
  blocks: [
    { kind: 'void', ring: [[24, -10.9], [43, -10.9], [35.2, 0.9], [24, 0.9]], label: 'Open to the atrium' },
    { kind: 'void', ring: [[46, -10.9], [60.5, -10.9], [60.5, -7.3], [52.3, 0.9], [38.2, 0.9]] },
    { kind: 'stairs', ring: [[40.1, -32.9], [48.4, -32.9], [48.4, -29.2], [40.1, -29.2]], label: 'Stairs' },
    { kind: 'lift', ring: [[49.9, -32.9], [54, -32.9], [54, -29.2], [49.9, -29.2]], label: 'Elevator' },
    { kind: 'solid', ring: [[20.1, -31.4], [38.6, -31.6], [39.6, -32.5], [39.6, -26.9], [27, -26.9], [27, -12.9], [20.1, -12.9]] },
    { kind: 'solid', ring: [[54.5, -30.6], [62.2, -30.5], [62.2, -26.9], [54.5, -26.9]] },
  ],
  areas: [
    { id: 'booths', name: 'Booths', seating: 'booths', pieces: row(7, 2.05, 0, ['booth', 28.6, -25.9, 90, 1.5, 1.95, 4]) },
    { id: 'tables', name: 'Tables for four', seating: 'tables', pieces: tables([29.5, 33.3, 37.1, 40.9], [-21.8, -18.4, -15]) },
    { id: 'group-tables', name: 'Group tables', seating: 'tables', note: "The USC's conference rooms on this floor are for bookings, not for studying.", pieces: [47.4, 54.4].flatMap(x => [-21.8, -16.6].map((y): Piece => ['table', x, y, 0, 3.6, 1.3, 8])) },
    { id: 'cubicles', name: 'Cubicles', seating: 'carrels', pieces: row(12, 0, 1.05, ['desk', 62, -25.2, 90, 1, 0.65, 1]) },
  ],
  rooms: [],
  sources: [
    { name: 'Student guide to places to study (Her Campus Western)', url: 'https://www.hercampus.com/school/western/places-study-around-western-and-london/' },
    { name: 'Student guide to the best study spots (Her Campus Western)', url: 'https://www.hercampus.com/school/western/best-study-spots-western-campus/' },
    { name: "Ivey students' guide to study spots, 2026", url: 'https://www.ivey.uwo.ca/hba/blog/2026/03/where-western-works-the-best-study-spots-on-campus/' },
    { name: "Photo of the atrium on the USC's page", url: 'https://westernusc.ca/services/reservations/spaces/atrium-lowerlevel-concretebeach/' },
    { name: 'Facilities Management plan of the lower level, 1998', url: 'https://www.uwo.ca/ppd/uwosi/UCC%20Fan%20104%20Shutdown%20May%207%202014%20PDF.pdf' },
  ],
};

export const UCC: BuildingPlans = { buildingId: 'ucc', frame: { x: -58.6, z: -98.2, turn: 10.2 }, floors: [MAIN, SECOND, THIRD] };
