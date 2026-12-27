import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan } from '@/lib/floors/types';

// Walls are from the 2017 plan. The study area has changed since: its furniture was placed from the Libraries' photos and may be a metre off.
// Guessed: where the armchairs stand now, how many window desks there are, and half of the back room.
const SECOND: FloorPlan = {
  floor: '2nd',
  basis: 'plan',
  outline: [
    [-23.55, -10.95], [-11.15, -10.95], [-11.15, -11.4], [-4.95, -11.4], [-4.95, -10.95], [17.55, -10.95], [17.55, -11.4], [23.3, -11.4], [23.3, -8.45], [23.95, -8.45],
    [23.95, -4.85], [23.3, -4.85], [23.3, 6.55], [26.45, 6.55], [26.45, 14.35], [21.55, 14.35], [21.55, 9.4], [-14.95, 9.4], [-14.95, -1.65], [-11.95, -1.65],
    [-11.95, -3.6], [-21.25, -3.6], [-21.25, -8.05], [-23.55, -8.05],
  ],
  walls: [
    // Staff rooms.
    [11.75, -10.9, 11.75, -4.1], [11.75, -3.1, 11.75, -2.3], [11.75, -2.3, 23.3, -2.3], [19.75, -11.3, 19.75, -9.2], [19.75, -8.15, 23.9, -8.15], [19.75, -7.1, 19.75, -5.15],
    [19.75, -5.15, 23.9, -5.15],
    // Round the entrance.
    [4.58, 2.95, 4.58, 9.3], [9.3, 4.5, 9.3, 9.3], [7.05, 7.2, 7.05, 9.3], [7.05, 7.2, 7.55, 7.2],
    // The back room.
    [23.2, 6.6, 23.2, 9.4], [21.55, 9.4, 22.05, 9.4], [22.8, 9.4, 23.25, 9.4],
    // Pillars.
    [0.35, -1.05, 0.85, -1.05, 0.5], [16.15, -1.05, 16.65, -1.05, 0.5],
  ],
  blocks: [
    { kind: 'room', ring: [[11.9, -10.8], [17.55, -10.8], [17.55, -11.2], [23.1, -11.2], [23.1, -2.45], [11.9, -2.45]], label: 'Staff offices' },
    { kind: 'desk', ring: [[-2.9, -0.7], [1.45, -0.7], [1.45, -4.9], [11.5, -4.9], [11.5, 1.5], [-2.9, 1.5]], label: 'Info Desk' },
    { kind: 'solid', ring: [[-14.8, -1.55], [-4.4, -1.55], [-4.4, -0.05], [-14.8, -0.05]] },
    // The stacks.
    { kind: 'shelves', ring: [[-19.5, -8.4], [0.3, -8.4], [0.3, -3.6], [-10.3, -3.6], [-10.3, -5.1], [-19.5, -5.1]], label: 'Stacks', turn: 90 },
    { kind: 'shelves', ring: [[1.5, -10.4], [11.5, -10.4], [11.5, -6.3], [1.5, -6.3]], turn: 90 },
    { kind: 'shelves', ring: [[12.2, 1.4], [21.6, 1.4], [21.6, 8.2], [12.2, 8.2]], turn: 90 },
    // Shelves on the walls of the study area.
    { kind: 'shelves', ring: [[-14.8, 0.3], [-14.4, 0.3], [-14.4, 8.7], [-14.8, 8.7]], turn: 90 },
    { kind: 'shelves', ring: [[-14.3, 0.05], [-4.6, 0.05], [-4.6, 0.45], [-14.3, 0.45]], turn: 0 },
  ],
  areas: [
    {
      id: 'study-tables', name: 'Tables in the main study area', seating: 'tables', at: [-7.1, 4.8],
      pieces: [
        ['table', -10.3, 3.1, 0, 1.85, 0.93, 4], ['table', -6.9, 3.6, 0, 1.85, 0.93, 4], ['table', -5.2, 1.5, 0, 1.85, 0.93, 4], ['table', -3.6, 3.7, 0, 1.85, 0.93, 4],
        ['table', -0.4, 4, 0, 1.85, 0.93, 4], ['table', -7.1, 6.1, 0, 1.85, 0.93, 4], ['round', -7.7, 8.4, 45, 1.1, 1.1, 4],
      ],
    },
    { id: 'high-table', name: 'High table with purple stools', seating: 'bar', pieces: [['table', -10.5, 5.35, 90, 2, 0.9, 4]] },
    {
      id: 'computers', name: 'Computers by the hall windows', seating: 'carrels',
      pieces: [-3.3, -12.4].flatMap(x => row(2, 1.2, 0, ['desk', x, 7.4, 180, 1.2, 0.75, 1], ['desk', x, 8.15, 0, 1.2, 0.75, 1])),
    },
    {
      id: 'armchairs', name: 'Black armchairs', seating: 'lounge',
      pieces: [
        ...row(3, 0, 0.75, ['armchair', 1.4, 4.9, -90, 0.75, 0.8, 1], ['armchair', 3.8, 4.9, 90, 0.75, 0.8, 1]),
        ...row(2, 0.8, 0, ['armchair', 2.2, 7.6, 0, 0.75, 0.8, 1], ['armchair', 2.2, 8.8, 180, 0.75, 0.8, 1]),
      ],
    },
    { id: 'carrels', name: 'Two carrels at the back', seating: 'carrels', outlets: 'most', noise: 'quiet', pieces: row(2, 0, 2.5, ['desk', -13.7, 3.6, 180, 1.2, 0.7, 1]) },
    {
      id: 'booths', name: 'Booths along the purple wall', seating: 'booths', outlets: 'most',
      pieces: [...row(2, 2.05, 0, ['booth', 17.85, -1.5, 90, 1.3, 1.95, 4]), ['armchair', 22.2, -1.7, 90, 0.75, 0.75, 1], ['armchair', 22.2, -0.4, 90, 0.75, 0.75, 1]],
    },
    {
      id: 'window-desks', name: 'Desks behind the stacks', seating: 'carrels', window: true, noise: 'quiet',
      pieces: [-22, -20.6, -19.2, -17.8, -16.4, -15, -9.4, -8, -3.6, -2.2].map(x => ['desk', x, -10.35, 0, 0.9, 0.6, 1]),
    },
    {
      id: 'back-room', name: 'Back room', seating: 'carrels', outlets: 'most', window: true, noise: 'quiet',
      room: [[23.2, 6.6], [26.4, 6.6], [26.4, 14.3], [21.6, 14.3], [21.6, 9.5], [23.2, 9.5]],
      pieces: [['desk', 25.95, 8.1, 90, 2, 0.75, 2], ['desk', 23.7, 7.9, -90, 1.8, 0.75, 2], ['desk', 24.1, 13.85, 180, 2, 0.75, 2]],
    },
  ],
  rooms: [],
  marks: [{ at: [5.8, 8.4], label: 'Entrance' }],
  sources: [
    { name: "Western Libraries' Space Master Plan, 2017 (page 32)", url: 'https://www.lib.uwo.ca/files/spacemasterplan/spacemasterplan.pdf' },
    { name: "Photos on the Music Library's study space page", url: 'https://www.lib.uwo.ca/music/studyspace.html' },
    { name: "Photos on the Music Library's home page", url: 'https://www.lib.uwo.ca/music/index.html' },
  ],
};

export const MUSIC: BuildingPlans = { buildingId: 'music', frame: { x: 381.85, z: 60.36, turn: -80.1 }, floors: [SECOND] };
