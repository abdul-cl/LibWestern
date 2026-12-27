import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan, XY } from '@/lib/floors/types';

const OUTLINE: XY[] = [
  [-40.95, 1.95], [-40.75, 6.2], [-36.9, 6.55], [-36.2, 15.3], [2.2, 15.35], [7.4, 18.05], [7.55, 21.9], [12.8, 21.8], [12.9, 17.2], [32.4, 17.25], [32.25, 10.75], [37, 2.75],
  [35.55, -7.7], [31.5, -13.15], [11.5, -13.15], [10.8, -23.05], [-6.5, -22.75], [-6.8, -18.2], [-23.5, -17.5], [-22.75, -7.7], [-37.25, -6.25], [-37.2, 1.5],
];
/** Everything north of the hallway, and east of the way to the south doors. */
const NORTH: XY[] = [
  [-37, 1.8], [-37.05, -6.05], [-22.55, -7.5], [-23.3, -17.3], [-6.6, -18], [-6.3, -22.55], [10.6, -22.85], [11.3, -12.95], [31.4, -12.95], [35.35, -7.6], [36.8, 2.7], [32.05, 10.7], [32.2, 17.05], [12.7, 17], [12.7, 1.8],
];
const ROOM_322: XY[] = [[-20, 6.4], [-1, 6.4], [-1, 15.15], [-20, 15.15]];

// The counter with the tables behind it, the red wall, the wood screen, the hallway and the windows are in one photo.
// Guessed: where in the building it is, the way of the hallway, and the number of tables.
const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'sketch',
  outline: OUTLINE,
  walls: [[-37.1, 1.9, 12.6, 1.9], [12.6, 1.9, 12.6, 17], [-36.9, 6.3, -13.2, 6.3], [-13.2, 6.3, -13.2, 15.2], [7.6, 6.3, 7.6, 17.9], [-13, 6.6, -8.2, 6.6, 0.12], [4.9, 6.3, 7.6, 6.3]],
  blocks: [
    { kind: 'solid', ring: NORTH },
    { kind: 'solid', ring: [[-36.7, 6.5], [-13.4, 6.5], [-13.4, 15.1], [-36, 15.1]] },
    { kind: 'cafe', ring: [[-0.6, 9.6], [4.9, 9.6], [4.9, 15.15], [-0.6, 15.15]], label: 'Tim Hortons' },
    { kind: 'solid', ring: [[5.1, 6.5], [7.4, 6.5], [7.4, 17.8], [5.1, 16.6]] },
  ],
  areas: [
    { id: 'window-tables', name: 'Tables by the windows', seating: 'tables', window: true, spot: 'hsb-tims', at: [-7, 12.1], pieces: row(5, 2.35, 0, ['table', -11.7, 13.6, 0, 1.2, 0.75, 4]) },
    { id: 'counter-tables', name: 'Tables beside the Tim Hortons', seating: 'tables', spot: 'hsb-tims', at: [-7, 8], note: 'Where on this floor it is has not been published', pieces: row(5, 2.35, 0, ['table', -11.7, 9.7, 0, 1.2, 0.75, 4]) },
  ],
  rooms: [],
  sources: [{ name: 'Photo of the Tim Hortons in the Health Sciences Building, Western Food Services', url: 'https://food.uwo.ca/tim-hortons-healthsci' }],
};

// The eight spaces and how many people each is for are from the booking page.
// Guessed: where on the floor room 322 is, its shape, and how the tables stand in it.
const THIRD: FloorPlan = {
  floor: '3rd',
  basis: 'sketch',
  outline: OUTLINE,
  walls: [
    [-37.1, 1.9, 12.6, 1.9], [12.6, 1.9, 12.6, 17], [-36.9, 6.2, -20.1, 6.2], [-20.1, 6.2, -11.4, 6.2], [-9.8, 6.2, 7.6, 6.2], [7.6, 6.2, 7.6, 17.9], [-20.1, 6.2, -20.1, 15.2], [-0.9, 6.2, -0.9, 15.2],
    // Screens between the spaces.
    [-16.2, 12.6, -16.2, 15.1, 0.08], [-12.4, 12.6, -12.4, 15.1, 0.08], [-8.6, 12.6, -8.6, 15.1, 0.08], [-4.8, 12.6, -4.8, 15.1, 0.08], [-15.6, 6.4, -15.6, 9, 0.08], [-5.4, 6.4, -5.4, 9, 0.08],
  ],
  blocks: [
    { kind: 'solid', ring: NORTH },
    { kind: 'solid', ring: [[-36.7, 6.4], [-20.3, 6.4], [-20.3, 15.1], [-36, 15.1]] },
    { kind: 'solid', ring: [[-0.7, 6.4], [7.4, 6.4], [7.4, 17.8], [2.3, 15.15], [-0.7, 15.15]] },
  ],
  areas: [
    {
      id: 'small-spaces', name: 'Room 322, spaces A to E', seating: 'tables', outlets: 'most', spot: 'hsb-research-commons', room: ROOM_322, at: [-10.5, 11.7], note: 'Tables for 4 and one desk (space D), all booked ahead. Where on this floor the room is has not been published.',
      pieces: [...row(4, 3.8, 0, ['table', -18.1, 13.7, 0, 1.4, 0.9, 4]), ['desk', -2.8, 14.5, 180, 1.4, 0.7, 1]],
    },
    {
      id: 'large-spaces', name: 'Room 322, spaces F to H', seating: 'tables', outlets: 'most', spot: 'hsb-research-commons', room: ROOM_322, at: [-10.5, 9.6], note: 'Tables for 6, all booked ahead',
      pieces: [['table', -17.8, 7.85, 0, 2, 1, 6], ['table', -13.6, 7.85, 0, 2, 1, 6], ['table', -3.2, 7.85, 0, 2, 1, 6]],
    },
  ],
  rooms: [],
  sources: [
    { name: 'Faculty of Health Sciences Research Commons, Western Libraries booking page', url: 'https://calendar.lib.uwo.ca/reserve/healthsciencesresearchcommons' },
    { name: 'Research space booking, School of Health Studies', url: 'https://www.uwo.ca/fhs/shs/about/research_book.html' },
  ],
};

export const HSB: BuildingPlans = { buildingId: 'hsb', frame: { x: 218.5, z: 272.6, turn: 19.3 }, floors: [MAIN, THIRD] };
