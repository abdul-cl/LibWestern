import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan } from '@/lib/floors/types';

// The outer walls, the hall from the entrance to the river windows, the blue wall, the ramp and rooms 113 to 117 are from the campus map and the architects' photos.
// Guessed: how many tables there are, where they and the cafe's counter stand, and how deep the rooms behind the hall are.
const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'sketch',
  outline: [
    [-42, -19], [-32, -19], [-32, -22.3], [-24, -22.3], [-24, -18.5], [29.7, -18.3], [29.7, -21.6], [37.1, -21.6], [37.1, -18.1], [44, -18.1], [44, 6.3], [39.2, 6.3], [39.2, 13.1], [43.4, 13.1], [43.4, 18.4],
    [-15.5, 18.6], [-15.5, 22.4], [-33.8, 22.2], [-33.8, 18.2], [-40.1, 18.2], [-40.1, 14], [-42, 13.9],
  ],
  walls: [
    // The pillars of the blue wall, the ramp and the purple wall with the mirror.
    ...[-31, -27, -23, -19].map((x): [number, number, number, number, number] => [x, 12.6, x, 13.1, 0.5]),
    [-24.5, 8.1, -16, 8.1, 0.4], [-8.4, 14.6, -8.4, 18.5, 0.3],
  ],
  blocks: [
    { kind: 'stairs', ring: [[-31.7, -22], [-24.3, -22], [-24.3, -19], [-31.7, -19]], label: 'Stairs' },
    { kind: 'stairs', ring: [[30, -21.3], [36.8, -21.3], [36.8, -18.4], [30, -18.4]], label: 'Stairs' },
    { kind: 'room', ring: [[-23.6, -18.3], [-2, -18.3], [-2, 6.3], [-16.5, 6.3], [-16.5, 0.6], [-23.6, 0.6]], label: 'Lecture hall' },
    { kind: 'washrooms', ring: [[-23.6, 0.8], [-16.7, 0.8], [-16.7, 6.3], [-23.6, 6.3]], label: 'Washrooms' },
    { kind: 'room', ring: [[-1.8, -18.2], [21.6, -18.2], [21.6, 6.3], [-1.8, 6.3]], label: 'Rooms 113 and 114' },
    { kind: 'room', ring: [[25.4, -15], [37, -15], [37, -17.9], [43.8, -17.9], [43.8, 6.1], [25.4, 6.3]], label: 'Room 117' },
    { kind: 'solid', ring: [[-41.8, -15.2], [-27.4, -15.2], [-27.4, 6.3], [-41.8, 6.3]] },
    { kind: 'solid', ring: [[-39.9, 14], [-36.8, 14], [-36.8, 18], [-39.9, 18]] },
    { kind: 'solid', ring: [[-33.6, 13.1], [-15.7, 13.1], [-15.7, 22.2], [-33.6, 22]] },
    { kind: 'cafe', ring: [[-15.4, 13.6], [-8.6, 13.6], [-8.6, 18.4], [-15.4, 18.4]], label: 'Purples Cafe' },
  ],
  areas: [
    {
      id: 'window-counter', name: 'Stools at the window counter', seating: 'bar', window: true, at: [-3.2, 16.6],
      pieces: row(3, 3.3, 0, ['bar', -6.5, 18, 180, 2.7, 0.45, 4]),
    },
    {
      id: 'cafe-tables', name: 'Tables by Purples Cafe', seating: 'tables', at: [-0.7, 12.5],
      pieces: row(5, 2.75, 0, ['table', -6.2, 14.7, 90, 1.5, 0.8, 4]),
    },
    {
      id: 'window-tables', name: 'Tables by the south windows', seating: 'tables', window: true, at: [16, 12.5],
      pieces: row(4, 5.4, 0, ['table', 7.8, 17.2, 90, 1.5, 0.8, 4], ['table', 10.5, 14.4, 90, 1.5, 0.8, 4]).slice(0, 7),
    },
    {
      id: 'river-tables', name: 'Tables by the river windows', seating: 'tables', window: true, draw: 'last', at: [36.4, 14],
      pieces: [['table', 36.6, 8, 0, 1.5, 0.8, 4], ['table', 36.6, 11.2, 0, 1.5, 0.8, 4], ['table', 41, 15.9, 90, 1.5, 0.8, 2]],
    },
  ],
  rooms: [],
  marks: [{ at: [-35.3, 16.6], label: 'Main entrance' }, { at: [-38.6, -17], label: 'North-west entrance' }, { at: [23.5, -16.6], label: 'North entrance' }],
  sources: [
    { name: 'Photos by the architects, Teeple', url: 'https://teeplearch.com/portfolio/north-campus-building/' },
    { name: "Purples Cafe on Hospitality Services' site", url: 'https://food.uwo.ca/purples-cafe' },
  ],
};

// The learning commons, the room with the booths, the reception desk, the lockers and what lies next to what are from the photos; the walls outside are from the campus map.
// Guessed: that rooms 210 and 220 are the glass rooms beside the lockers, how big the rooms are, and everything beyond the booths.
const SECOND: FloorPlan = {
  floor: '2nd',
  basis: 'sketch',
  outline: [
    [-42, -19], [-32, -19], [-32, -22.3], [-24, -22.3], [-24, -18.5], [29.7, -18.3], [29.7, -21.6], [37.1, -21.6], [37.1, -18.1], [44, -18.1], [44, 6.3], [39.2, 6.3], [39.2, 13.1], [43.4, 13.1], [43.4, 18.4],
    [-40.1, 18.2], [-40.1, 14], [-42, 13.9],
  ],
  walls: [
    // Glass: the commons, with its doors, and the room with the booths.
    [-27, -8.2, -15.8, -8.2, 0.1], [-13.6, -8.2, -3.6, -8.2, 0.1], [-3.6, -18.4, -3.6, -13.2, 0.2], [-3.6, -11, -3.6, -8.2, 0.1],
    [0.2, -15.6, 0.2, -8.2, 0.1], [0.2, -8.2, 6.4, -8.2, 0.1], [7.6, -8.2, 9.2, -8.2, 0.1], [0.2, -15.6, 9.2, -15.6, 0.2], [9.2, -15.6, 9.2, -8.2, 0.2],
    // The pillars between the high tables.
    [-7.2, -13.3, -7.2, -12.7, 0.5],
  ],
  blocks: [
    { kind: 'stairs', ring: [[-31.7, -22], [-24.3, -22], [-24.3, -19], [-31.7, -19]], label: 'Stairs' },
    { kind: 'stairs', ring: [[30, -21.3], [36.8, -21.3], [36.8, -18.4], [30, -18.4]], label: 'Stairs' },
    { kind: 'desk', ring: [[-26.9, -13], [-24.6, -13], [-24.6, -8.4], [-26.9, -8.4]], label: 'Reception (200)' },
    { kind: 'solid', ring: [[-41.8, -18.8], [-32.2, -18.8], [-32.2, -17], [-27.2, -17], [-27.2, 6.3], [-41.8, 6.3]] },
    { kind: 'solid', ring: [[0.4, -18.2], [9.2, -18.2], [9.2, -15.8], [0.4, -15.8]] },
    { kind: 'solid', ring: [[9.4, -18.2], [31, -18.2], [31, -8.2], [9.4, -8.2]], label: 'Offices' },
    { kind: 'solid', ring: [[-4.4, -4.4], [0, -4.4], [0, 1.4], [-4.4, 1.4]], label: 'Lockers' },
    { kind: 'solid', ring: [[34.6, -17.9], [43.8, -17.9], [43.8, 6.1], [34.6, 6.1]] },
    { kind: 'solid', ring: [[5, -4.4], [34.4, -4.4], [34.4, 6.1], [5, 6.1]], label: 'Offices and meeting rooms' },
    { kind: 'solid', ring: [[-27, 1.6], [0, 1.6], [0, 6.1], [-27, 6.1]] },
    { kind: 'solid', ring: [[8, -10.4], [9, -10.4], [9, -15.4], [8, -15.4]], label: 'Kitchen' },
    { kind: 'solid', ring: [[-39.9, 13.2], [43.2, 13.2], [43.2, 18.2], [-39.9, 18]] },
    { kind: 'void', ring: [[-41.8, 6.3], [0, 6.3], [0, 13.1], [-41.8, 13.1]], label: 'Open to the hall below' },
    { kind: 'void', ring: [[11.6, 6.3], [39, 6.3], [39, 13.1], [5, 13.1], [5, 9.6], [11.6, 9.6]], label: 'Open to the hall below' },
    { kind: 'stairs', ring: [[5, 7], [11.4, 7], [11.4, 9.4], [5, 9.4]], label: 'Stairs up' },
  ],
  areas: [
    {
      id: 'window-counter', name: 'Counter along the windows', seating: 'bar', window: true, spot: 'ncb-commons', at: [-15.3, -16.3],
      pieces: row(2, 4.4, 0, ['bar', -19.2, -17.9, 0, 3.6, 0.6, 5]),
    },
    {
      id: 'benches', name: 'Benches with small tables', seating: 'bench', window: true, spot: 'ncb-commons', at: [-15.2, -12.4],
      pieces: [
        ['sofa', -17.4, -14.3, 180, 2.6, 0.7, 3], ['sofa', -17.4, -13.6, 0, 2.6, 0.7, 3], ['sofa', -13, -14.3, 180, 2.6, 0.7, 3], ['sofa', -13, -13.6, 0, 2.6, 0.7, 3],
        ['sofa', -9.6, -17.9, 0, 3, 0.7, 4], ['sofa', -4.1, -15.2, 90, 2.2, 0.7, 2], ['sofa', -5.4, -11.9, 0, 1.8, 0.7, 2],
      ],
    },
    {
      id: 'high-tables', name: 'High tables between the pillars', seating: 'tables', spot: 'ncb-commons', at: [-6.6, -14.4],
      pieces: [['table', -8.4, -13, 0, 1.6, 0.75, 2], ['table', -6, -13, 0, 1.6, 0.75, 2]],
    },
    {
      id: 'red-chairs', name: 'Red lounge chairs', seating: 'lounge', spot: 'ncb-commons', at: [-17.8, -10.4],
      pieces: [
        ['armchair', -24.6, -15.6, -90, 0.75, 0.75, 1], ['armchair', -22.6, -15.6, 90, 0.75, 0.75, 1], ['armchair', -22.6, -11.4, -45, 0.75, 0.75, 1], ['armchair', -21.4, -9.4, 180, 0.75, 0.75, 1],
        ['armchair', -10.4, -9.2, 160, 0.75, 0.75, 1], ['armchair', -9.2, -9.2, 200, 0.75, 0.75, 1],
      ],
    },
    {
      id: 'booths', name: 'High-backed booths and tables', seating: 'booths', spot: 'ncb-commons', note: 'In the glass room with the kitchen', at: [4.2, -11.9],
      pieces: [['booth', 1.3, -13.8, 0, 1.4, 1.9, 4], ['booth', 1.3, -11.7, 0, 1.4, 1.9, 4], ['round', 5.4, -14, 0, 1.1, 1.1, 4], ['table', 5, -9.9, 0, 1.6, 0.8, 4]],
    },
    {
      id: 'room-210', name: 'Room 210', seating: 'tables', at: [-19.6, 0.5], spot: 'ncb-science-rooms', room: [[-22, -4.4], [-13.4, -4.4], [-13.4, 1.4], [-22, 1.4]],
      pieces: [['table', -19.4, -1.4, 0, 1.8, 1, 4], ['sofa', -14, -1.6, 90, 1.6, 0.8, 2], ['sofa', -16, 0.9, 180, 1.6, 0.8, 2]],
    },
    {
      id: 'room-220', name: 'Room 220', seating: 'tables', at: [-10.9, 0.5], spot: 'ncb-science-rooms', room: [[-13.2, -4.4], [-4.6, -4.4], [-4.6, 1.4], [-13.2, 1.4]],
      pieces: [['table', -10.6, -1.4, 0, 1.8, 1, 4], ['sofa', -5.2, -1.6, 90, 1.6, 0.8, 2], ['sofa', -7.2, 0.9, 180, 1.6, 0.8, 2]],
    },
  ],
  rooms: [],
  sources: [
    { name: 'Photos by the architects of the second floor, Nicholson Sheffield', url: 'https://nicholsonsheffield.ca/project/western-north-campus-building/' },
    { name: "The Faculty of Science's page on rooms 210 and 220", url: 'https://www.uwo.ca/sci/undergraduate/current_students/booking_meeting_spaces.html' },
    { name: 'Photos by the architects of the building, Teeple', url: 'https://teeplearch.com/portfolio/north-campus-building/' },
  ],
};

export const NCB: BuildingPlans = { buildingId: 'ncb', frame: { x: 503.6, z: -283.6, turn: -39.1 }, floors: [MAIN, SECOND] };
