import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan, Wall, XY } from '@/lib/floors/types';

const OUTLINE: XY[] = [
  [-26, -31.2], [25.9, -31], [25.9, -15.2], [26.7, -15.1], [26.7, 15.8], [30.6, 15.9], [30.7, 22.3], [28.6, 22.3], [28.7, 33.5], [16.1, 33.4], [16.2, 26.7], [2.7, 26.7], [2.7, 28.8],
  [-3.1, 28.7], [-3.2, 26.7], [-17, 26.6], [-17, 32.9], [-29, 32.8], [-29, 15.7], [-27, 15.7], [-27, -16], [-26, -16],
];

/** The two white columns of the atrium that far down the plan. */
const columns = (y: number): Wall[] => [[-5.6, y, -4.8, y, 0.8], [4.8, y, 5.6, y, 0.8]];

const SOURCES: FloorPlan['sources'] = [
  { name: 'Photos of the atrium and Room 106 by the architects, aTRR', url: 'https://atrr.ca/projects/education/western-university-physics-and-astronomy-building/' },
  { name: 'Photos of the atrium by Conference Services', url: 'https://cateringandconferences.uwo.ca/venues' },
  { name: "What fits in the atrium, on the university's room bookings page", url: 'https://www.ipb.uwo.ca/reservations/rooms/auditoriumslarge-lecture-theatres.html' },
  { name: "Western's virtual tour, the south front", url: 'https://virtualtour.uwo.ca' },
  { name: "Western Thrive's study spots, 2023", url: 'https://www.uwo.ca/se/thrive/blog/2023/my-top-5-study-spots-on-campus.html' },
];

// Drawn from photos and the building's outline: no floor plan is published. What stands where in the atrium is from the photos.
// Guessed: the atrium's size, how many couches there are, where the west hallway leads, and that everything else round it is closed to visitors.
const LOWER: FloorPlan = {
  floor: 'Lower level',
  basis: 'sketch',
  outline: OUTLINE,
  walls: [...columns(-1.4), ...columns(6)],
  blocks: [
    { kind: 'solid', ring: [[-25.8, -31], [25.7, -30.8], [25.7, -15], [26.5, -14.9], [26.5, 15.9], [12.7, 15.9], [12.7, -1.8], [-6.4, -1.8], [-6.4, -0.9], [-6.9, -0.9], [-6.9, -1.4], [-15.2, -1.4], [-15.2, 2.4], [-6.9, 2.4], [-6.9, 0.7], [-6.4, 0.7], [-6.4, 15.9], [-26.8, 15.9], [-26.8, -15.8], [-25.8, -15.8]] },
    {
      kind: 'solid',
      ring: [[-28.8, 15.9], [-6.4, 15.9], [-6.4, 12.1], [12.7, 12.1], [12.7, 15.9], [30.4, 16.1], [30.5, 22.1], [28.4, 22.1], [28.5, 33.3], [16.3, 33.2], [16.4, 26.5], [2.5, 26.5], [2.5, 28.6], [-2.9, 28.5], [-3, 26.5], [-16.8, 26.4], [-16.8, 32.7], [-28.8, 32.6]],
    },
    { kind: 'stairs', ring: [[-0.5, -1.2], [6.3, -1.2], [6.3, 0.7], [-0.5, 0.7]], label: 'Glass stairs' },
    { kind: 'stairs', ring: [[-15, -1.2], [-12.4, -1.2], [-12.4, 2.2], [-15, 2.2]], label: 'Stairs' },
  ],
  areas: [
    { id: 'high-tables', name: 'Two high tables with stools', seating: 'bar', pieces: row(2, 0, 2.3, ['bar', 1.6, 2.59, 0, 3.6, 0.38, 6], ['bar', 1.6, 2.21, 180, 3.6, 0.38, 6]) },
    {
      id: 'couches', name: 'Red couches along the stone walls', seating: 'lounge', at: [-1.4, 6.9],
      pieces: [
        ...row(2, 0, 2.2, ['sofa', -5.7, 1.9, -90, 2.1, 0.8, 3]), ['sofa', -5.7, 8.3, -90, 2.1, 0.8, 3], ['sofa', -3.2, 11.4, 180, 2.1, 0.8, 3], ['sofa', 4.2, 11.4, 180, 2.1, 0.8, 3],
      ],
    },
    { id: 'gallery-couches', name: 'Couches under the gallery', seating: 'lounge', pieces: row(2, 0, 4.2, ['sofa', 12, 3.6, 90, 2.1, 0.8, 3]) },
    { id: 'small-table', name: 'Small table in the Lower Atrium', seating: 'tables', at: [-0.6, 9.7], pieces: [['table', -1.8, 8.4, 0, 1, 0.8, 4]] },
    { id: 'hallway-table', name: 'Table in the west hallway', seating: 'tables', at: [-9.6, 3.2], pieces: [['table', -9.6, 1.7, 90, 0.8, 0.7, 2]] },
  ],
  rooms: [],
  sources: SOURCES,
};

// From the same photos. The Upper Atrium is the north half: the wall at its end is only two floors high, like the north addition.
// Guessed: how the hallways run from the two entrances, and which corner Room 106 is in (its windows are those of the older, south part).
const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'sketch',
  outline: OUTLINE,
  walls: [...columns(-14.4), ...columns(-1.5), [-28.8, 17, -17, 17], [-17, 17, -17, 17.5], [-17, 19.1, -17, 26.6]],
  blocks: [
    { kind: 'solid', ring: [[-25.8, -31], [6.8, -30.9], [6.8, -24.3], [0.9, -24.3], [0.9, -15.7], [-6.4, -15.7], [-6.4, -5], [-9.6, -5], [-9.6, -1.4], [-15.2, -1.4], [-15.2, 2.4], [-9.6, 2.4], [-9.6, 16.9], [-28.8, 16.9], [-28.8, 15.9], [-26.8, 15.9], [-26.8, -15.8], [-25.8, -15.8]] },
    { kind: 'solid', ring: [[9.8, -30.9], [25.7, -30.8], [25.7, -15], [26.5, -14.9], [26.5, 15.9], [12.7, 15.9], [12.7, -6], [6.4, -6], [6.4, -15.7], [3.1, -15.7], [3.1, -22.1], [9.8, -22.1]] },
    {
      kind: 'solid',
      ring: [[-7, -2.4], [-6.4, -2.4], [-6.4, 12.1], [12.7, 12.1], [12.7, 15.9], [30.4, 16.1], [30.5, 22.1], [28.4, 22.1], [28.5, 33.3], [16.3, 33.2], [16.4, 26.5], [2.3, 26.5], [2.3, 16.9], [-7, 16.9]],
    },
    { kind: 'solid', ring: [[-16.8, 19.7], [-2.7, 19.7], [-2.7, 26.5], [-16.8, 26.4]] },
    { kind: 'stairs', ring: [[-15, -1.2], [-12.4, -1.2], [-12.4, 2.2], [-15, 2.2]], label: 'Stairs' },
    { kind: 'void', ring: [[-6.1, -1], [-0.7, -1], [-0.7, 1], [6.2, 1], [6.2, 11.8], [-6.1, 11.8]], label: 'Lower Atrium below' },
    { kind: 'stairs', ring: [[-0.5, -1.1], [6.4, -1.1], [6.4, 0.8], [-0.5, 0.8]], label: 'Glass stairs' },
  ],
  areas: [
    { id: 'edge-couches', spot: 'pab-upper-atrium', name: 'Red couches overlooking the Lower Atrium', seating: 'lounge', pieces: row(5, 2.25, 0, ['sofa', -4.5, -2.4, 180, 2.1, 0.8, 3]) },
    { id: 'wall-couches', spot: 'pab-upper-atrium', name: 'Red couches along the stone wall', seating: 'lounge', at: [3.6, -13.8], pieces: row(3, 0, 2.3, ['sofa', 5.7, -12, 90, 2.1, 0.8, 3]) },
    {
      id: 'tables', spot: 'pab-upper-atrium', name: 'Tables in the Upper Atrium', seating: 'tables', at: [-1.6, -9.4],
      pieces: [['table', -2.5, -7.2, 0, 1.2, 0.9, 4], ['table', 2.6, -8, 0, 1.2, 0.9, 4], ['table', -0.4, -11.1, 0, 1.2, 0.9, 4], ['table', -3.6, -13.6, 0, 1.2, 0.9, 4]],
    },
    {
      id: 'room-106', spot: 'pab-lecture-halls', name: 'Room 106', seating: 'lecture', outlets: 'most', window: true, room: [[-28.8, 17.1], [-17.1, 17.1], [-17.1, 32.6], [-28.8, 32.5]],
      note: 'A lecture room, free when there is no class. Its place on this floor is our guess.',
      pieces: row(6, -1.1, 0, ['bar', -21.6, 21.3, 90, 5.8, 0.45, 8], ['bar', -21.6, 28.4, 90, 5.8, 0.45, 8]),
    },
  ],
  rooms: [],
  marks: [{ at: [8.3, -30.5], label: 'North entrance' }, { at: [-0.2, 28.2], label: 'South entrance' }],
  sources: SOURCES,
};

export const PAB: BuildingPlans = { buildingId: 'pab', frame: { x: 234.7, z: -214.6, turn: -21.4 }, floors: [LOWER, MAIN] };
