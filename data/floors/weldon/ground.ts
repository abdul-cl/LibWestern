import { row } from '@/lib/floors/pieces';
import type { FloorPlan } from '@/lib/floors/types';
import { GROUND_WALLS } from './walls';

// Walls from the 2017 plan. The moving shelves, benches, small tables and tall tables stand where photos taken since the renovation
// show them. How the other tables, the computers and the lounge seats stand is a guess, and so is what is where in the Scholars Lab.
export const GROUND: FloorPlan = {
  floor: 'Ground',
  basis: 'plan',
  outline: [
    [-39.3, -26.4], [-36, -26.4], [-36, -23], [-23.3, -23], [-23.3, -32.5], [-18.4, -32.5], [-18.4, -27.2], [-20.8, -27.2], [-20.8, -21.1],
    [-8.1, -8.5], [8.8, -8.5], [8.8, -4.1], [15.1, -4.1], [15.1, -1.3], [19.6, -1.3], [19.6, 0.6], [29.8, 0.6], [29.8, -9.6], [46.7, -9.6],
    [46.7, 1.9], [51.2, 1.9], [51.2, 9], [53.6, 9], [59.4, 3.2], [69.1, 12.7], [60, 21.8], [55, 16.8], [45.9, 25.9], [51, 30.8], [41.9, 39.9],
    [32.8, 30.8], [30.4, 33.2], [39.6, 42.3], [30.5, 51.4], [25.4, 46.3], [16.4, 55.3], [21.4, 60.4], [12.4, 69.4], [3.3, 60.3], [8.7, 54.9],
    [8.7, 51.6], [5.4, 51.6], [5.4, 54.9], [-3.3, 54.9], [-3.3, 51.6], [0.5, 51.6], [0.5, 47], [-10, 47], [-10, 31.5], [1.6, 31.5],
    [1.6, 25], [-3.1, 25], [-3.1, 19.9], [-8, 19.9], [-8, 0.4], [-10.4, 0.4], [-22.1, -11.3], [-38.4, -11.3], [-38.4, -20.1], [-39.3, -20.1],
  ],
  walls: GROUND_WALLS,
  blocks: [
    { kind: 'stairs', ring: [[-39.2, -26.3], [-36.1, -26.3], [-36.1, -20.2], [-39.2, -20.2]], label: 'Stairs' },
    { kind: 'lift', ring: [[-30.5, -20.5], [-24.7, -20.5], [-24.7, -18.1], [-30.5, -18.1]], label: 'Elevators' },
    { kind: 'lift', ring: [[-20.7, -30.2], [-18.5, -30.2], [-18.5, -27.4], [-20.7, -27.4]] },
    { kind: 'solid', ring: [[-23.2, -32.4], [-18.5, -32.4], [-18.5, -30.3], [-20.8, -30.3], [-20.8, -29.7], [-23.2, -29.7]] },
    { kind: 'solid', ring: [[-38.3, -20], [-30.6, -20], [-30.6, -18], [-24.6, -18], [-24.6, -20.4], [-23.2, -20.4], [-8.3, -5.5], [-8.3, 0.3], [-10.4, 0.3], [-22, -11.4], [-38.3, -11.4]] },
    { kind: 'solid', ring: [[-6.2, -8.4], [-1.5, -8.4], [-1.5, -4.3], [1.5, -4.3], [1.5, -2.8], [-4.8, -2.8], [-4.8, -4.3], [-6.2, -4.3]] },
    { kind: 'solid', ring: [[-7.9, -1.5], [-1.2, -1.5], [-1.2, 13.8], [1.5, 13.8], [1.5, 15.5], [-4.8, 15.5], [-4.8, 13.9], [-7.9, 13.9]] },
    { kind: 'shelves', ring: [[-1, -1.1], [6.2, -1.1], [6.2, 13.6], [-1, 13.6]], label: 'Journals (moving shelves)' },
    { kind: 'shelves', ring: [[2.2, -8.3], [8.4, -8.3], [8.4, -3.2], [2.2, -3.2]] },
    { kind: 'shelves', ring: [[15.5, -1.1], [19.3, -1.1], [19.3, 7.7], [15.5, 7.7]] },
    { kind: 'stairs', ring: [[9.2, -3.9], [13.3, -3.9], [13.3, 4.2], [9.2, 4.2]], label: 'Stairs up' },
    { kind: 'solid', ring: [[13.6, -4], [15.1, -4], [15.1, 7.8], [13.6, 7.8]] },
    { kind: 'stairs', ring: [[-3, 20], [0.2, 20], [0.2, 24.9], [-3, 24.9]] },
    { kind: 'shelves', ring: [[1.7, 20.1], [17.1, 20.1], [17.1, 31.3], [1.7, 31.3]], label: 'Map collection', turn: 90 },
    { kind: 'desk', ring: [[10.5, 31.7], [15.6, 31.7], [15.6, 32.5], [10.5, 32.5]] },
    { kind: 'solid', ring: [[-9.9, 31.6], [1.5, 31.6], [1.5, 46.9], [-9.9, 46.9]], label: 'Staff' },
    { kind: 'stairs', ring: [[-3.2, 51.7], [5.3, 51.7], [5.3, 54.8], [-3.2, 54.8]], label: 'Stairs' },
    { kind: 'shelves', ring: [[8.9, 51.8], [15.7, 51.8], [15.7, 55], [21.2, 60.4], [12.4, 69.2], [3.5, 60.3], [8.9, 55]], label: 'Maps' },
    { kind: 'room', ring: [[23.1, 38.7], [24.9, 38.7], [30.4, 33.4], [39.4, 42.3], [30.5, 51.2], [25.1, 45.7], [23.1, 45.7]], label: 'Classroom' },
    { kind: 'washrooms', ring: [[21.9, 27.3], [24.4, 27.3], [28.4, 31.4], [27.5, 32.5], [23.9, 36.2], [21.9, 36.2]], label: 'Washrooms' },
    { kind: 'stairs', ring: [[24.8, 27.1], [26.7, 24.9], [31.1, 29.2], [28.9, 31.3]] },
    { kind: 'lift', ring: [[29, 22.3], [31.1, 22.3], [31.1, 24.4], [29, 24.4]] },
    { kind: 'solid', ring: [[31.2, 22.3], [36, 22.3], [36, 24.6], [32.9, 27.6], [31.4, 29.1], [26.9, 24.6], [26.9, 22.3], [28.9, 22.3], [28.9, 24.5], [31.2, 24.5]] },
    { kind: 'room', ring: [[19.7, 0.7], [29.7, 0.7], [29.7, 17.4], [19.7, 17.4]], label: 'Graduate Student Commons' },
    { kind: 'room', ring: [[37.3, -9.5], [46.6, -9.5], [46.6, 2], [51.1, 2], [51.1, 16.1], [54.9, 16.7], [45.8, 25.8], [45.4, 21.9], [27, 21.9], [27, 18.9], [31.1, 18.8], [31.1, 17.5], [29.9, 17.5], [29.9, -5.7], [37.3, -5.7]], label: 'Scholars Lab' },
    { kind: 'room', ring: [[51.3, 9.1], [53.7, 9.1], [59.4, 3.4], [68.9, 12.7], [60, 21.6], [55, 16.5], [51.3, 16]] },
    { kind: 'room', ring: [[38.4, 22], [45.3, 22], [45.8, 26], [50.8, 30.8], [41.9, 39.7], [33, 30.8], [38.4, 25.4]] },
  ],
  areas: [
    {
      id: 'benches', name: 'Benches facing the stairs', seating: 'bench',
      pieces: row(2, 0, -4.6, ['sofa', 9.1, 13.5, -90, 3.6, 0.8, 4]),
    },
    {
      id: 'small-tables', name: 'Small tables along the path', seating: 'tables',
      pieces: row(4, 2.5, 0, ['table', 3.3, 19.1, 90, 0.75, 0.75, 2]),
    },
    {
      id: 'shelf-booths', name: 'Booths by the moving shelves', seating: 'booths',
      pieces: row(2, 2.2, 0, ['booth', 2.9, 14.6, 90, 1.5, 2, 4]),
    },
    {
      id: 'tall-tables', name: 'Tall tables under the skylight', seating: 'tables', outlets: 'most', noise: 'quiet',
      pieces: [['table', 11.4, 42.2, 0, 3.8, 1.4, 10], ['table', 16, 42.2, 0, 3.8, 1.4, 10], ['table', 20.7, 42.4, 90, 4.2, 0.9, 8]],
    },
    {
      id: 'map-tables', name: 'Study tables by the map collection', seating: 'tables', noise: 'quiet',
      pieces: [
        ...row(5, 2.8, 0, ['table', 3.6, 34.3, 0, 1.8, 0.9, 4]),
        ...row(2, 2.8, 0, ['table', 3.6, 36.9, 0, 1.8, 0.9, 4], ['table', 10.9, 36.9, 0, 1.8, 0.9, 4]),
      ],
    },
    {
      id: 'map-computers', name: 'Map and Data Centre computers', seating: 'carrels', outlets: 'most', noise: 'quiet', at: [5.2, 44.4],
      pieces: [...row(4, 1.3, 0, ['desk', 3.6, 41.7, 180, 1.2, 0.7, 1]), ...row(3, 1.3, 0, ['desk', 3.6, 42.5, 0, 1.2, 0.7, 1])],
    },
    {
      id: 'map-lounge', name: 'Window lounge by room 17A', seating: 'lounge', window: true, noise: 'quiet',
      pieces: [
        ...row(4, -2, 2, ['booth', 23, 47.4, 45, 0.8, 2, 2]),
        ['sofa', 17.9, 46.7, 0, 2.2, 0.8, 3], ['sofa', 21, 46.7, 0, 2.2, 0.8, 3], ['armchair', 16.6, 49, -90, 0.8, 0.8, 1], ['armchair', 16.6, 50.3, -90, 0.8, 0.8, 1],
      ],
    },
  ],
  rooms: [
    { eid: 9364, ring: [[12.4, 45.7], [15.8, 45.7], [15.8, 51.6], [12.4, 51.6]] },
    { eid: 9365, ring: [[5.4, 45.7], [8.7, 45.7], [8.7, 51.6], [5.4, 51.6]] },
    { eid: 35267, ring: [[30, -9.4], [33.6, -9.4], [33.6, -5.8], [30, -5.8]], approx: true },
    { eid: 35268, ring: [[33.6, -9.4], [37.2, -9.4], [37.2, -5.8], [33.6, -5.8]], approx: true },
  ],
  marks: [{ at: [20.2, 28.6], label: 'Map and Data Centre' }],
  sources: [
    { name: "Western Libraries' space master plan, 2017", url: 'https://www.lib.uwo.ca/files/spacemasterplan/spacemasterplan.pdf' },
    { name: 'Map and Data Centre, study space', url: 'https://www.lib.uwo.ca/madgic/studyspace.html' },
    { name: "Weldon's study space page, with photos", url: 'https://www.lib.uwo.ca/weldon/studyspace.html' },
    { name: 'Photos of the renovation in Architect magazine', url: 'https://www.architectmagazine.com/project-gallery/weldon-library-revitalization-phase-one_o' },
  ],
};
