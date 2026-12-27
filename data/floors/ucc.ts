import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan, Piece, PlanArea, PlanBlock, Wall, XY } from '@/lib/floors/types';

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

/** A high table for two beside a railing, a stool at each end. */
const highTwo = (x: number, y: number): Piece[] => [['bar', x - 0.18, y, 90, 0.7, 0.35, 1], ['bar', x + 0.18, y, -90, 0.7, 0.35, 1]];

const round = (n: number) => Math.round(n * 100) / 100;

/** The pillars on both sides of the atrium, where they stand on the balconies. */
const PILLARS: Wall[] = [...[-1.7, 2.7, 7.3, 11.6].map((x): XY => [x, 1.5]), ...[-1.5, 6.9, 11.6].map((x): XY => [x, 14.4])].map(([x, y]) => [round(x - 0.3), y, round(x + 0.3), y, 0.6]);

/** The atrium's main staircase. */
const STAIRS: PlanBlock = { kind: 'stairs', ring: [[-14.3, 3.2], [-8.6, 3.2], [-8.6, 8.4], [-10.8, 8.4], [-10.8, 10.9], [-14.3, 10.9]], label: 'Stairs' };

/** The opening over the atrium, on both sides of the bridge that crosses it. */
const overAtrium = (east: XY[]): PlanBlock[] => [
  { kind: 'void', ring: [[-4.6, 1.9], [11.3, 1.9], [-1.8, 13.9], [-4.6, 13.9]] },
  { kind: 'void', ring: [[15.5, 1.9], ...east, [2.4, 13.9]], label: 'Open to the atrium' },
];

/** A place in The Spoke: this far along its straight window wall from the corner by the main doors, and this far into the room. */
const inSpoke = (along: number, into: number): XY => [round(20.2 + 0.696 * along - 0.718 * into), round(13.3 + 0.718 * along + 0.696 * into)];

/** A place in The Spoke by its curved windows: so many degrees round, and this far from the middle of the curve. */
const onCurve = (angle: number, distance: number): XY => {
  const a = (angle * Math.PI) / 180;
  return [round(10.7 + distance * Math.cos(a)), round(20.2 + distance * Math.sin(a))];
};

/** The curved windows of The Spoke, from the stairs round to its west door. */
const CURVE: XY[] = [[32.8, 38.2], [29.1, 41.8], [25.4, 43.9], [19.7, 46.7], [15.2, 47.3], [10.7, 47.8], [2.3, 46.1], [-4.5, 42.5], [-10.7, 37.2], [-14.6, 31.2]];

const SPOKE: XY[] = [[12.8, 14.1], [19.4, 14.1], [20.2, 13.3], [38.8, 32.5], ...CURVE, [-14.6, 18.7], [12.8, 18.7]];

const IN_SPOKE: PlanArea[] = [
  {
    id: 'spoke-high-tables', name: 'Long high tables in The Spoke', seating: 'bar', at: [6.4, 31.2],
    pieces: [[1.4, 15.4], [1.4, 20.6], [1.4, 25.8], [4.2, 20.6], [4.2, 25.8]].flatMap(([along, into]): Piece[] => [
      ['bar', ...inSpoke(along - 0.22, into), 135.9, 4.4, 0.44, 6], ['bar', ...inSpoke(along + 0.22, into), -44.1, 4.4, 0.44, 6],
    ]),
  },
  {
    id: 'spoke-tables', name: 'Tables for four in The Spoke', seating: 'tables', at: [21.4, 27.2],
    pieces: [7.6, 11.2, 14.8].flatMap(along => [4.2, 7.5, 10.8, 14.1, 17.4, 20.7, 24].map((into): Piece => ['table', ...inSpoke(along, into), -44.1, 1.4, 0.8, 4])),
  },
  {
    id: 'spoke-booths', name: "Booths by The Spoke's windows", seating: 'booths', window: true, at: [14.6, 45.4],
    pieces: [62, 68, 74, 80, 86, 92, 98, 104].map(angle => ['booth', ...onCurve(angle, 25.7), angle, 1.4, 1.9, 4]),
  },
  {
    id: 'spoke-window-counter', name: "Counters at The Spoke's windows", seating: 'bar', window: true, at: [28.6, 23.6],
    pieces: [...[5, 9, 13].map((along): Piece => ['bar', ...inSpoke(along, 0.6), 45.9, 2.8, 0.45, 4]), ...[46.5, 53.5].map((angle): Piece => ['bar', ...onCurve(angle, 26.7), angle + 90, 2.8, 0.45, 4])],
  },
  { id: 'spoke-bar', name: "Stools at The Spoke's bar", seating: 'bar', at: [-5.4, 34.2], pieces: [['bar', -6.05, 35.9, 206.9, 7.3, 0.6, 11]] },
  { id: 'spoke-west-tables', name: "Tables at The Spoke's west end", seating: 'tables', window: true, at: [-11.4, 25.9], pieces: row(3, 0, 2.9, ['table', -11.4, 23, 0, 1.4, 0.8, 4]) },
];

/** Glass and pillars round the atrium, from the USC's plan. */
const ATRIUM_WALLS: Wall[] = [
  // The wall behind the stage, the pillars of the north and the south side, and the recess of the lounge.
  [-14.5, 2.45, -5.1, 2.45], [-2, 2.26, -1.4, 2.26, 0.6], [2.4, 2.26, 3, 2.26, 0.6], [7, 2.26, 7.6, 2.26, 0.6], [11, 2.66, 12.3, 2.66, 0.6], [18.4, 2.66, 19, 2.66, 0.6], [25.8, 2.66, 26.4, 2.66, 0.6],
  [-6.3, 14.6, -5.7, 14.6, 0.6], [6.6, 14.6, 7.2, 14.6, 0.6], [10.8, 14.4, 12.7, 14.4, 0.7], [3.5, 14, 3.5, 18.5], [12.7, 14, 12.7, 18.7], [-3.5, 18.6, 12.7, 18.6],
  // The passage to the Food Hub, and the way on to the east.
  [12.8, 1.7, 14.5, 0.1], [14.5, -4.8, 14.5, 0.1], [18.3, -2.3, 18.3, -1], [18.3, -1, 26.5, -1], [30.6, -1.4, 33.3, -1.4], [28.1, 2.7, 33.3, 2.7],
  // The glass porch at the main doors.
  [21.4, 12, 20.6, 10.5, 0.12], [20.6, 8.4, 21.2, 7, 0.12], [21.2, 7, 22.9, 5.8, 0.12], [25.3, 5.7, 26.8, 6.4, 0.12],
];

// Two USC plans, placed by the outer walls and a 1998 plan of the floor below. The Spoke's walls are the building's; its furniture was placed from a 360-degree picture.
// Guessed: how the furniture stands in Mustang Lounge, how far Starbucks reaches since it was rebuilt, and what is behind the counters of the Food Hub. The grey parts are unknown.
const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'plan',
  outline: [
    // Mustang Lounge, West and East, the elevators and the Food Hub.
    [-56.05, -21.65], [-20.6, -21.65], [-20.6, -24.7], [-13.1, -24.7], [-13.1, -21.65], [4.6, -21.65], [4.6, -14.2], [33.4, -14.2],
    // The main doors, The Spoke and the stage.
    [33.4, 5.1], [28.1, 5.1], [20.2, 13.3], [38.8, 32.5], ...CURVE, [-14.6, 2],
    [-12.8, 2], [-12.8, 0.2], [-14.4, 0.2], [-14.4, -4.1], [-31.1, -4.1], [-31.1, 0.2], [-56.05, 0.2],
  ],
  walls: [
    // The stage.
    [-54.2, -7.35, -54.2, -3.2], [-54.2, -3.2, -49.7, -3.2], [-49.7, -8.5, -49.7, -3.2], [-55.9, -19.25, -49.7, -19.25], [-49.7, -19.25, -49.7, -17.4],
    // Between Mustang Lounge West and East, and between the lounge and the elevators, with their double doors.
    [-21.7, -19.6, -21.7, -16.4], [-22.6, -16.4, -20.9, -16.4, 0.75], [-22.6, -7.4, -20.9, -7.4, 0.75], [-21.7, -7.4, -21.7, -5.9], [-4.7, -21.6, -4.7, -14.9], [-4.7, -11, -4.7, 1.9],
    // Pillars in the lounge.
    [-13.4, -16.85, -12.8, -16.85, 0.65], [-13.4, -7, -12.8, -7, 0.65],
    ...ATRIUM_WALLS,
    // The Spoke's front, open to the atrium, and its back wall.
    [12.7, 14, 14, 14], [-14.5, 18.7, -3.5, 18.7],
  ],
  blocks: [
    { kind: 'room', ring: [[-55.8, -21.4], [-21.9, -21.4], [-21.9, -4.35], [-31.35, -4.35], [-31.35, -0.05], [-55.8, -0.05]], label: 'Mustang Lounge West (event hall)' },
    ELEVATORS,
    STAIRS,
    { kind: 'stairs', ring: [[-6, 3.2], [-4.7, 3.2], [-4.7, 11.4], [-7.8, 11.4], [-7.8, 10.2], [-6, 10.2]] },
    { kind: 'solid', ring: [[-0.9, -8.6], [4.6, -8.6], [4.6, -4.9], [-0.9, -4.9]] },
    { kind: 'solid', ring: [[4.7, -14], [14.9, -14], [14.9, -5.4], [14.4, -4.9], [4.7, -4.9]] },
    { kind: 'solid', ring: [[-14.4, 14.1], [-8.4, 14.1], [-8.4, 16.4], [-3.5, 16.4], [-3.5, 18.5], [-14.4, 18.5]] },
    { kind: 'cafe', ring: [[-0.2, -1.8], [6.9, -1.8], [6.9, 1.6], [-0.2, 1.6]], label: 'Jugo Juice' },
    { kind: 'cafe', ring: [[7.7, -1.8], [14.2, -1.8], [14.2, 0], [12.7, 1.4], [7.7, 1.4]], label: 'Tim Hortons' },
    { kind: 'cafe', ring: [[15.2, -14], [33.2, -14], [33.2, -7.6], [15.2, -7.6]], label: 'UCC Food Hub' },
    { kind: 'cafe', ring: [[-3.3, 14], [3.3, 14], [3.3, 18.4], [-3.3, 18.4]], label: 'Starbucks' },
    { kind: 'cafe', ring: [[6.4, 18.9], [12.4, 18.9], [11.6, 21], [9, 22.6], [6.4, 22.6]], label: 'Spoke Cafe' },
    { kind: 'room', ring: [[-8, 18.9], [6.2, 18.9], [6.2, 22.5], [3.2, 26], [1, 29.2], [-1.2, 31], [-4.5, 31.5], [-8, 31]], label: "The Spoke's kitchen" },
    { kind: 'cafe', ring: [[-1.65, 37.9], [2.8, 39.4], [2.4, 45.9], [-4.4, 42.3], [-10.2, 36.9], [-9.7, 35.5], [-2.9, 38.7]], label: 'Bar' },
    { kind: 'stairs', ring: [[33.1, 27.2], [38.4, 32.4], [32.7, 37.9], [27.3, 32.6]], label: 'Stairs' },
  ],
  areas: [
    { id: 'round-tables', name: 'Round tables in Mustang Lounge', seating: 'tables', spot: 'ucc-atrium', pieces: [-20, -17, -14, -10, -7].flatMap(y => [-19.9, -16.8, -13.1, -10.1].filter(x => x !== -13.1 || (y !== -17 && y !== -7)).map((x): Piece => ['round', x, y, 0, 1.3, 1.3, 5])) },
    { id: 'high-tables', name: 'High tables in Mustang Lounge', seating: 'bar', spot: 'ucc-atrium', pieces: [-20.1, -17.3, -9.2, -6.4, -3.6].flatMap(y => highTable(-6.5, y)) },
    {
      id: 'lounge-chairs', name: 'Lounge chairs in Mustang Lounge', seating: 'lounge', spot: 'ucc-atrium', at: [-11.2, -1.6],
      pieces: [...[group(-18.8, -23), group(-15, -23), group(-12.7, -1.6), group(-9.7, -1.6)].flat(), ...row(4, 1.15, 0, ['armchair', -18.8, -4.7, 180, 0.8, 0.8, 1])],
    },
    {
      id: 'atrium-lounge', name: 'USC Atrium Lounge', seating: 'tables', spot: 'ucc-atrium', note: 'Small tables along a wall bench. The tables in the middle of the atrium are for clubs and vendors.',
      pieces: [
        ...row(4, 2.15, 0, ['sofa', 4.85, 18.05, 180, 2.1, 0.65, 3]), ...row(5, 1.8, 0, ['table', 4.5, 17.2, 180, 0.75, 0.75, 1]),
        ['table', 5.1, 15.2, 90, 1, 0.8, 4], ['table', 9.1, 15.2, 90, 1, 0.8, 4],
      ],
    },
    ...IN_SPOKE.map(a => ({ ...a, spot: 'ucc-spoke', room: SPOKE })),
  ],
  rooms: [],
  marks: [{ at: [24.2, 8.9], label: 'Main doors' }, { at: [16.2, 15.6], label: 'The Spoke' }, { at: [8, 8], label: 'Atrium' }, { at: [-52.4, -13], label: 'Stage' }],
  sources: [
    { name: "The USC's plan of the atrium, 2022", url: 'https://westernusc.ca/services/reservations/spaces/atrium-lowerlevel-concretebeach/' },
    { name: "The USC's plan of Mustang Lounge, 2022", url: 'https://westernusc.ca/services/reservations/spaces/mustang-lounge/' },
    { name: "The USC's page on The Spoke (220 seats)", url: 'https://westernusc.ca/services/thespoke/' },
    { name: "Western's virtual tour, The Spoke and the atrium", url: 'https://virtualtour.uwo.ca/uwo/home/featured-tours/' },
    { name: 'The cafes and their photos, Hospitality Services', url: 'https://food.uwo.ca/find-food' },
    { name: 'OpenStreetMap: the main entrance and the cafes', url: 'https://www.openstreetmap.org/#map=19/43.00873/-81.27594' },
    { name: 'Facilities Management plan of the lower level, 1998', url: 'https://www.uwo.ca/ppd/uwosi/UCC%20Fan%20104%20Shutdown%20May%207%202014%20PDF.pdf' },
    { name: "Photo in Western's Thrive blog, 2025", url: 'https://www.uwo.ca/se/thrive/blog/2025/hidden-campus-gems.html' },
  ],
};

// No plan is published. The atrium is the one of the Main floor; its balconies, bridge and tables are from a 360-degree picture taken on the bridge, the rest from photos.
// Guessed: how far The Wave and The Cove reach, where the Fireplace Lounge and Club Space 260 are and how large they are, and how the furniture there stands.
const SECOND: FloorPlan = {
  floor: '2nd',
  basis: 'sketch',
  outline: [
    [-49.9, -21.65], [4.6, -21.65], [4.6, -8.4], [49.1, -8.4], [49.1, 5.1], [28.1, 5.1], [19.4, 14.1], [16, 18.5], [-14.6, 18.5], [-14.6, 2],
    [-31.2, 2], [-31.2, -4.1], [-49.9, -4.1],
  ],
  walls: [
    ...PILLARS,
    // Club Space 260, with its door to the elevators.
    [-15.5, -8.9, -4.7, -8.9], [-15.5, -8.9, -15.5, 1.9], [-4.7, -8.9, -4.7, -4.4], [-4.7, -2.4, -4.7, 1.9],
  ],
  blocks: [
    { kind: 'void', ring: [[-49.6, -21.35], [-22.6, -21.35], [-22.6, -4.4], [-49.6, -4.4]], label: 'Open to Mustang Lounge West' },
    ELEVATORS,
    STAIRS,
    ...overAtrium([[19.5, 1.9], [19.5, 13.9]]),
    { kind: 'solid', ring: [[-0.9, -8.2], [11.5, -8.2], [11.5, -2], [-0.9, -2]] },
    { kind: 'room', ring: [[11.7, -8.2], [20.5, -8.2], [20.5, -2], [11.7, -2]], label: 'McKellar Room' },
    { kind: 'solid', ring: [[20.7, -8.2], [29.1, -8.2], [29.1, -5.4], [20.7, -5.4]] },
    { kind: 'cafe', ring: [[24.3, -5.3], [29.1, -5.3], [29.1, -2.2], [24.3, -2.2]], label: 'The Cove' },
    { kind: 'cafe', ring: [[29.3, -8.2], [48.9, -8.2], [48.9, 4.9], [29.3, 4.9]], label: 'The Wave' },
    { kind: 'solid', ring: [[-14.4, 11.1], [-8.6, 11.1], [-8.6, 18.3], [-14.4, 18.3]] },
  ],
  areas: [
    { id: 'railing-tables', name: 'High tables over the atrium', seating: 'bar', spot: 'ucc-2nd-atrium', at: [0.6, 0], pieces: [[-3.4, 1.3], [0.5, 1.3], [5, 1.3], [9.4, 1.3], [4.6, 14.6], [9.2, 14.6], [14.2, 14.6]].flatMap(([x, y]) => highTwo(x, y)) },
    {
      id: 'arch-window', name: 'Seats by the big arched window', seating: 'tables', at: [24.6, 0.9], spot: 'ucc-2nd-atrium', window: true, note: 'Over the main doors, next to The Cove.',
      pieces: [['table', 21.6, 9.7, 134, 1.4, 0.8, 4], ['table', 23.9, 7.2, 134, 1.4, 0.8, 4], ['armchair', 21, 3.2, 0, 0.8, 0.8, 1], ['armchair', 22.4, 3.2, 0, 0.8, 0.8, 1], ['armchair', 20.7, 5.6, -90, 0.8, 0.8, 1], ['armchair', 20.7, 7, -90, 0.8, 0.8, 1], ...highTwo(26, 3.4), ...highTwo(20.5, 12)],
    },
    { id: 'balcony-counter', name: 'Counter along the balcony railing', seating: 'bar', spot: 'ucc-mustang-lounge', at: [-20.2, -12.4], pieces: row(3, 0, 5, ['bar', -22.1, -17.4, -90, 2.8, 0.45, 4]) },
    { id: 'balcony-tables', name: 'Tables on the balcony', seating: 'tables', spot: 'ucc-mustang-lounge', pieces: tables([-15.6, -10.4], [-17.8, -13]) },
    {
      id: 'fireplace', name: 'Fireplace Lounge', seating: 'lounge', outlets: 'most', spot: 'ucc-mustang-lounge',
      pieces: [['bar', -29.4, -3.8, 0, 2.1, 0.45, 3], ['sofa', -25.2, -2.2, 0, 2.1, 0.85, 3], ['sofa', -25.2, 1.4, 180, 2.1, 0.85, 3], ['sofa', -28.6, 1.4, 180, 2.1, 0.85, 3]],
    },
    {
      id: 'club-space', name: 'Club Space 260', seating: 'tables', spot: 'ucc-mustang-lounge', note: 'Open to anyone by day, unless it is booked.',
      room: [[-15.4, -8.8], [-4.8, -8.8], [-4.8, 1.85], [-15.4, 1.85]], pieces: tables([-13.8, -11.4, -9, -6.6], [-6.8, -3.5, -0.2]).slice(0, 10),
    },
  ],
  rooms: [],
  marks: [{ at: [3.9, 10.6], label: 'Bridge' }],
  sources: [
    { name: "Western's virtual tour, the atrium from the 2nd floor", url: 'https://virtualtour.uwo.ca/uwo/home/featured-tours/' },
    { name: 'USC Voice on The Cove, 2025', url: 'https://uscvoice.ca/2025/12/usc-unveils-new-quick-service-eatery-the-cove/' },
    { name: "Western's Thrive blog on the seats next to The Cove, 2026", url: 'https://www.uwo.ca/se/thrive/blog/2026/from-lattes-to-late-nights-your-exam-season-cafe-crawl.html' },
    { name: "Photos on the USC's Mustang Lounge page", url: 'https://westernusc.ca/services/reservations/spaces/mustang-lounge/' },
    { name: "The USC's page on Club Space 260", url: 'https://westernusc.ca/services/reservations/spaces/club-space-260/' },
    { name: "Western's Thrive blog on the Fireplace Lounge, 2021", url: 'https://www.uwo.ca/se/thrive/blog/2021/9_underrated_spots_on_campus_.html' },
    { name: "Western's Thrive blog on the top floor of Mustang Lounge, 2025", url: 'https://www.uwo.ca/se/thrive/blog/2025/hidden-campus-gems.html' },
    { name: 'Student guide to hidden study spots (Her Campus Western)', url: 'https://www.hercampus.com/school/western/hidden-study-spots/' },
  ],
};

// No plan is published. The atrium with its balconies and bridge is the one of the floors below, as photos show.
// Students describe the booths, tables and cubicles; where on the floor they and the conference rooms are, and how many there are, is a guess.
const THIRD: FloorPlan = {
  floor: '3rd',
  basis: 'sketch',
  outline: [[-4.7, -21.65], [33.4, -21.65], [33.4, 5.1], [28.1, 5.1], [19.4, 14.1], [16, 18.5], [-14.6, 18.5], [-14.6, 2], [-4.7, 2]],
  walls: PILLARS,
  blocks: [
    ELEVATORS,
    STAIRS,
    ...overAtrium([[27.8, 1.9], [27.8, 5], [19.4, 13.7], [19.3, 13.9]]),
    { kind: 'solid', ring: [[-0.9, -8.6], [4.4, -8.6], [4.4, -2], [-0.9, -2]] },
    { kind: 'room', ring: [[7, -6.4], [33.2, -6.4], [33.2, -2], [7, -2]], label: 'USC conference rooms' },
    { kind: 'solid', ring: [[-14.4, 11.1], [-8.6, 11.1], [-8.6, 18.3], [-14.4, 18.3]] },
  ],
  areas: [
    { id: 'booths', name: 'Booths', seating: 'booths', pieces: row(7, 2.05, 0, ['booth', 7.6, -20.5, 90, 1.5, 1.95, 4]) },
    { id: 'tables', name: 'Tables for four', seating: 'tables', pieces: tables([8.4, 12.2, 16, 19.8], [-16.4, -13, -9.6]) },
    { id: 'group-tables', name: 'Group tables', seating: 'tables', note: "The USC's conference rooms on this floor are for bookings, not for studying.", pieces: [23.9, 28.7].flatMap(x => [-16.4, -11.2].map((y): Piece => ['table', x, y, 0, 3.4, 1.3, 8])) },
    { id: 'cubicles', name: 'Cubicles', seating: 'carrels', pieces: row(12, 0, 1.05, ['desk', 32.8, -20.5, 90, 1, 0.65, 1]) },
  ],
  rooms: [],
  sources: [
    { name: 'Student guide to places to study (Her Campus Western)', url: 'https://www.hercampus.com/school/western/places-study-around-western-and-london/' },
    { name: 'Student guide to the best study spots (Her Campus Western)', url: 'https://www.hercampus.com/school/western/best-study-spots-western-campus/' },
    { name: "Ivey students' guide to study spots, 2026", url: 'https://www.ivey.uwo.ca/hba/blog/2026/03/where-western-works-the-best-study-spots-on-campus/' },
    { name: "Western's virtual tour, the atrium with its three floors", url: 'https://virtualtour.uwo.ca/uwo/home/featured-tours/' },
    { name: "The USC's page on its conference rooms", url: 'https://westernusc.ca/services/reservations/spaces/conference-rooms/' },
    { name: "The USC's plan of the atrium, 2022", url: 'https://westernusc.ca/services/reservations/spaces/atrium-lowerlevel-concretebeach/' },
  ],
};

export const UCC: BuildingPlans = { buildingId: 'ucc', frame: { x: -58.6, z: -98.2, turn: 10.2 }, floors: [MAIN, SECOND, THIRD] };
