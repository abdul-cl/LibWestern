import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan, Piece, XY } from '@/lib/floors/types';

/** The building's outer walls, from the campus map. The Student Life Centre is on the right. */
const OUTLINE: XY[] = [
  [-12.3, -25.8], [-2.35, -25.8], [-2.35, -20.9], [0.8, -20.9], [0.8, -18.65], [4.4, -18.65], [4.4, -21.2], [13.3, -21.2], [13.3, -18.4], [18.7, -18.4], [18.7, 4.85],
  [22.6, 4.85], [22.6, 17.7], [17.3, 17.7], [17.3, 19.6], [-3, 19.6], [-3, 21.6], [-19.5, 21.6], [-19.5, -10.6], [-17.5, -10.6], [-17.5, -18.65], [-12.3, -18.65],
];

/** Both floors away from the entrance, where nothing is published: the group rooms, offices, shelves and stairs must be somewhere here. */
const FAR_SIDE: XY[] = [[18.5, 5.05], [22.4, 5.05], [22.4, 17.5], [17.1, 17.5], [17.1, 19.4], [-3.2, 19.4], [-3.2, 21.4], [-19.3, 21.4], [-19.3, 3.6], [4.8, 3.6]];

/** Tables for four at every pair of these places. */
const tables = (xs: number[], ys: number[]): Piece[] => ys.flatMap(y => xs.map((x): Piece => ['table', x, y, 0, 1.8, 1, 4]));

/** Two rows of desks back to back, `n` long. */
const backToBack = (n: number, x: number, y: number, length: number): Piece[] => row(n, length + 0.05, 0, ['desk', x, y - 0.35, 180, length, 0.65, 1], ['desk', x, y + 0.35, 0, length, 0.65, 1]);

// No plan is published, so where everything stands is a guess; the entrance is where the paths on the campus map lead. The 76 study
// stations, 24 reading chairs and 12 computers are from a search summary of King's news of 2022, which is no longer online.
const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'sketch',
  outline: OUTLINE,
  walls: [],
  blocks: [
    { kind: 'solid', ring: [[4.8, -5.6], [18.5, -5.6], ...FAR_SIDE] },
    { kind: 'desk', ring: [[5.6, -12.4], [11.6, -12.4], [11.6, -10], [5.6, -10]], label: 'Service Desk' },
  ],
  areas: [
    {
      id: 'study-tables', name: 'Study tables', seating: 'tables', note: "Group rooms and the study pods are booked on myKing's.",
      pieces: tables([-11.4, -7.7, -4, -0.3], [-15.6, -12.2, -8.8]),
    },
    { id: 'stations', name: 'Single study stations', seating: 'carrels', pieces: [-16.2, -5.2].flatMap(x => backToBack(7, x, -2, 1.2)) },
    {
      id: 'reading-chairs', name: 'Reading chairs', seating: 'lounge', at: [-7.3, -21.9],
      pieces: [[-10.2, -23.7], [-4.5, -23.7], [-10.2, -20.1], [-4.5, -20.1], [-15.7, -16.6], [-15.7, -12.6]].flatMap(([x, y]): Piece[] => [
        ['armchair', x - 1, y, -90, 0.8, 0.8, 1], ['armchair', x + 1, y, 90, 0.8, 0.8, 1], ['armchair', x, y - 1, 0, 0.8, 0.8, 1], ['armchair', x, y + 1, 180, 0.8, 0.8, 1],
      ]),
    },
    {
      id: 'computers', name: 'Computers', seating: 'carrels', at: [16.1, -7.3],
      pieces: row(6, 0, 1.3, ['desk', 18.1, -15.6, 90, 1.2, 0.75, 1], ['desk', 14.2, -15.6, -90, 1.2, 0.75, 1]),
    },
  ],
  rooms: [],
  marks: [{ at: [8.9, -19.6], label: 'Entrance' }],
  sources: [
    { name: "Academica on the library's reopening and the Elizabeth Russell Achievement Centre, 2022", url: 'https://academica.ca/top-ten/kings-uc-celebrates-reopening-of-renovated-library-new-elizabeth-russell-achievement-centre/' },
    { name: "King's page on its campus spaces", url: 'https://kings.uwo.ca/our-campus/campus-spaces/' },
    { name: "Western's Thrive blog, 2024", url: 'https://www.uwo.ca/se/thrive/blog/2024/my-top-5-study-spots-on-campus.html' },
  ],
};

// No plan is published. King's says it is a silent floor with plenty of carrels. Guessed: how many carrels and tables there are,
// where they stand, and which walls have the large windows.
const SECOND: FloorPlan = {
  floor: '2nd',
  basis: 'sketch',
  outline: OUTLINE,
  walls: [],
  blocks: [{ kind: 'solid', ring: [[4.8, -18.45], [4.8, -21], [13.1, -21], [13.1, -18.2], [18.5, -18.2], ...FAR_SIDE] }],
  areas: [
    {
      id: 'window-tables', name: 'Tables by the large windows', seating: 'tables', window: true, at: [-7.3, -22.1],
      pieces: [...tables([-9.9, -4.8], [-23.7, -20.5]), ...row(4, 0, 3.2, ['table', -17.6, -8.6, 90, 1.8, 1, 4])],
    },
    { id: 'side-carrels', name: 'Carrels near the windows', seating: 'carrels', pieces: [-14.8, -9.6, -4.4, 0.8].flatMap(y => backToBack(3, -11.6, y, 1.1)) },
    { id: 'middle-carrels', name: 'Carrels in the middle', seating: 'carrels', pieces: [-14.8, -9.6, -4.4, 0.8].flatMap(y => backToBack(3, -2.9, y, 1.1)) },
  ],
  rooms: [],
  sources: [
    { name: "King's page on its campus spaces", url: 'https://kings.uwo.ca/our-campus/campus-spaces/' },
    { name: "Western's Thrive blog, 2025", url: 'https://www.uwo.ca/se/thrive/blog/2025/hidden-campus-gems.html' },
  ],
};

export const KINGS: BuildingPlans = { buildingId: 'kings', frame: { x: 1542.3, z: -350.2, turn: -21.1 }, floors: [MAIN, SECOND] };
