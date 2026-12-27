import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan, Wall, XY } from '@/lib/floors/types';

const OUTLINE: XY[] = [[-16, -47], [16, -47], [16, 46.9], [-16, 46.9]];

const SOURCES: FloorPlan['sources'] = [
  { name: "Panoramas of the atrium and the gallery in Western's virtual tour, 2023", url: 'https://virtualtour.uwo.ca/uwo/engineering/aceb-atrium' },
  { name: "Western Engineering's page on the building", url: 'https://www.eng.uwo.ca/departments-units/amit-chakma-engineering-building/innovative_features.html' },
  { name: 'Photos by the architects, Perkins&Will', url: 'https://perkinswill.com/news/amit-chakma-engineering-building-achieves-leed-platinum-certification/' },
];

/** The columns along the gallery downstairs. */
const COLUMNS: Wall[] = [-24, -15, -6, 3, 12, 21, 30, 39].map((y): Wall => [-11.9, y, -11.9, y + 0.5, 0.45]);

// The atrium was measured in the panorama; the hall below the steps, its stairs and tables are placed from the architects' photo.
// Guessed: how far down the hall the tables and the big stairs are, and the sizes of the rooms.
const GROUND: FloorPlan = {
  floor: 'Ground',
  basis: 'sketch',
  outline: OUTLINE,
  walls: [
    ...COLUMNS, [-10.4, -34, -10.4, -29, 0.2], [-13.1, -34, -13.1, -8, 0.15],
    // The old stone wall of the building next door, with the way through.
    [-10.5, -46.7, 0.4, -46.7, 0.6], [2.4, -46.7, 16, -46.7, 0.6],
  ],
  blocks: [
    { kind: 'stairs', ring: [[-12.9, -33.8], [-10.6, -33.8], [-10.6, -29.2], [-12.9, -29.2]], label: 'Steps down' },
    { kind: 'stairs', ring: [[-15.8, 25], [-13.4, 25], [-13.4, 37], [-15.8, 37]], label: 'Stairs up' },
    { kind: 'room', ring: [[-4.4, -34], [9.4, -34], [9.4, -19], [-4.4, -19]], label: 'Large classroom' },
    { kind: 'solid', ring: [[9.6, -34], [15.8, -34], [15.8, -19], [9.6, -19]] },
    { kind: 'solid', ring: [[-8.4, -34], [-4.6, -34], [-4.6, -19], [-8.4, -19]] },
    { kind: 'room', ring: [[-8.4, -18.8], [15.8, -18.8], [15.8, 13], [-8.4, 13]], label: 'Classrooms and workshops' },
    { kind: 'room', ring: [[-8.4, 15.4], [15.8, 15.4], [15.8, 46.7], [-8.4, 46.7]], label: 'Classrooms' },
    { kind: 'solid', ring: [[-6, 13.2], [15.8, 13.2], [15.8, 15.2], [-6, 15.2]] },
  ],
  areas: [
    {
      id: 'stone-wall', name: 'Tables by the old stone wall', seating: 'tables', at: [3.6, -43.2],
      pieces: [
        ['sofa', -4.9, -46, 0, 2.4, 0.6, 2], ['bar', -4.9, -45.1, 0, 1.3, 0.7, 2],
        ['sofa', -1.8, -46, 0, 1.6, 0.6, 2],
        ['sofa', 5, -46, 0, 3.6, 0.6, 3], ['round', 7.6, -45.2, 0, 0.8, 0.8, 2], ['round', 11.6, -44.9, 0, 0.9, 0.9, 3],
      ],
    },
    {
      id: 'east-doors', name: 'Tables by the east doors', seating: 'tables', window: true, at: [12.4, -38.5],
      pieces: [['sofa', 12.6, -35.1, 180, 2.6, 0.6, 2], ['bar', 12, -36.1, 180, 0.8, 0.7, 1], ['bar', 13.4, -36.1, 180, 0.8, 0.7, 1]],
    },
    {
      id: 'hall-tables', name: 'Tables below the stairs', seating: 'tables', window: true, note: 'Down the steps from the atrium, a bench on the window side of each', at: [-12.4, 6.4],
      pieces: row(4, 0, 2.5, ['table', -14.7, 9, 90, 0.8, 0.8, 2]),
    },
  ],
  rooms: [],
  marks: [{ at: [-14.4, -20], label: 'Ramp' }, { at: [-13.2, -41.6], label: 'West entrance' }, { at: [13, -41.4], label: 'East entrance' }, { at: [1.4, -47.6], label: 'To Spencer Engineering' }],
  sources: SOURCES,
};

// The gallery with its counters, the glass classroom and the opening over the atrium were measured in the panorama; the lounge is from the architects' photo.
// Guessed: how many tables stand in the lounge, how far it goes, and everything east of the gallery.
const SECOND: FloorPlan = {
  floor: '2nd',
  basis: 'sketch',
  outline: OUTLINE,
  walls: [
    // The columns by the windows, the old stone wall and the glass front of the classroom, with its doors.
    ...[-29.5, -21.5, -13.5, -5.5, 3, 12.5, 21.5].map((y): Wall => [-15.6, y, -15.6, y + 0.5, 0.45]),
    [-10.5, -46.7, 0.4, -46.7, 0.6], [2.4, -46.7, 16, -46.7, 0.6], [-11.3, -3.6, -11.3, 3.4, 0.1],
  ],
  blocks: [
    { kind: 'void', ring: [[-10.3, -43.4], [-8.4, -43.4], [-8.4, -34.2], [-10.3, -34.2]] },
    { kind: 'void', ring: [[-10.3, -44.6], [11.5, -44.6], [11.5, -34.2], [-5.4, -34.2], [-5.4, -43.4], [-10.3, -43.4]], label: 'Open to the atrium' },
    { kind: 'stairs', ring: [[-8.4, -43.4], [-5.4, -43.4], [-5.4, -34.2], [-8.4, -34.2]], label: 'Stairs up' },
    { kind: 'void', ring: [[-13.4, 25], [-11.5, 25], [-11.5, 46.7], [-15.8, 46.7], [-15.8, 37], [-13.4, 37]] },
    { kind: 'stairs', ring: [[-15.8, 25], [-13.4, 25], [-13.4, 37], [-15.8, 37]], label: 'Stairs down' },
    { kind: 'room', ring: [[-11.3, -5.2], [3, -5.2], [3, 4.8], [-11.3, 4.8]], label: 'Glass classroom' },
    { kind: 'room', ring: [[-11.3, -23.4], [3, -23.4], [3, -5.4], [-11.3, -5.4]], label: 'Classroom' },
    { kind: 'solid', ring: [[3.2, -23.4], [15.8, -23.4], [15.8, 4.8], [3.2, 4.8]], label: 'Labs and classrooms' },
    { kind: 'solid', ring: [[-11.3, 5], [15.8, 5], [15.8, 46.7], [-11.3, 46.7]], label: 'Labs and classrooms' },
  ],
  areas: [
    {
      id: 'window-counters', name: 'Counters over Western Road', seating: 'bar', window: true, outlets: 'most', at: [-13.2, 7.5],
      pieces: [17.3, 8, -1, -9.3].map(y => ['bar', -15.4, y, -90, 5.4, 0.7, 6]),
    },
    {
      id: 'gallery-tables', name: 'Tables along the west windows', seating: 'tables', window: true, at: [-12.6, -25.4],
      pieces: [-16.2, -19.2, -23.8, -27].map(y => ['table', -14.4, y, 0, 1.6, 0.75, 4]),
    },
    {
      id: 'lounge-tables', name: 'Tables with blue chairs in the lounge', seating: 'tables', at: [2, -28.2],
      pieces: [['table', -7.6, -30.2, 0, 1.6, 0.8, 4], ['table', -2.6, -26, 0, 1.6, 0.8, 4], ['table', 2.2, -30.2, 0, 1.6, 0.8, 4], ['table', 6.8, -26, 0, 1.6, 0.8, 4], ['table', 11.8, -30.2, 0, 1.6, 0.8, 4]],
    },
    {
      id: 'armchairs', name: 'Leather armchairs round the atrium', seating: 'lounge', window: true, at: [-13.4, -39.8],
      pieces: [
        ...row(2, 0, 4.6, ['armchair', -14.9, -44.6, 0, 0.85, 0.85, 1], ['armchair', -13.7, -44.6, 0, 0.85, 0.85, 1], ['armchair', -14.9, -42.3, 180, 0.85, 0.85, 1], ['armchair', -13.7, -42.3, 180, 0.85, 0.85, 1]),
        ['armchair', -4.4, -33.3, 0, 0.85, 0.85, 1], ['armchair', -1.6, -33.3, 0, 0.85, 0.85, 1], ['armchair', 5.2, -33.3, 0, 0.85, 0.85, 1], ['armchair', 6.5, -33.3, 0, 0.85, 0.85, 1],
      ],
    },
    {
      id: 'rail-bench', name: 'Benches at the atrium rail', seating: 'bench', at: [-7, -45.6],
      pieces: [['sofa', -10.8, -41.8, 90, 2.4, 0.6, 4], ['sofa', -10.8, -38.2, 90, 2.4, 0.6, 4]],
    },
  ],
  rooms: [],
  marks: [{ at: [1.4, -47.6], label: 'To Spencer Engineering' }],
  sources: SOURCES,
};

export const ACEB: BuildingPlans = { buildingId: 'aceb', frame: { x: -64.5, z: 398.1, turn: -4.3 }, floors: [GROUND, SECOND] };
