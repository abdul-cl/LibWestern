import { row } from '@/lib/floors/pieces';
import type { FloorPlan } from '@/lib/floors/types';
import { SECOND_WALLS } from './walls';

// Walls and study zones from the 2017 plan. A photo shows the tables along the wall with outlets, one table across from them and
// where the rows along the classrooms begin; how many tables stand elsewhere is a guess. So is which study room is which.
export const SECOND: FloorPlan = {
  floor: '2nd',
  basis: 'plan',
  outline: [
    [-39.7, -25], [-38.7, -26.1], [-37.2, -26.1], [-36.2, -25], [-36.2, -22.75], [-23.3, -22.75], [-23.3, -35.5], [-25.6, -35.5], [-26.7, -36.6],
    [-26.7, -38], [-25.6, -39.1], [-21.5, -39.1], [-20.4, -38.1], [-15.2, -38.1], [-15.2, -31.9], [15.5, -31.9], [15.5, -38.1], [17.2, -38.1],
    [18.3, -39.1], [24.2, -39.1], [25.3, -38], [25.3, -36.6], [24.2, -35.5], [20, -35.5], [20, -2.3], [24.2, -2.3], [25.3, -1.2], [25.3, 0.1],
    [24.2, 1.2], [23.2, 1.2], [23.2, 23.8], [0.6, 23.8], [0.6, 24.7], [-0.5, 25.8], [-1.9, 25.8], [-3, 24.7], [-3, 20.7], [-36.2, 20.7],
    [-36.2, 24.7], [-37.3, 25.8], [-38.6, 25.8], [-39.7, 24.7], [-39.7, 19.3], [-38.6, 18.2], [-38.6, 16.1], [-32.6, 16.1], [-32.6, -14.5],
    [-38.7, -14.5], [-38.7, -19.7], [-39.7, -20.8],
  ],
  walls: SECOND_WALLS,
  blocks: [
    { kind: 'stairs', ring: [[-39.6, -25], [-38.7, -26], [-37.2, -26], [-36.3, -25], [-36.3, -19.9], [-38.7, -19.9], [-39.6, -20.8]], label: 'Stairs' },
    { kind: 'stairs', ring: [[-25.6, -39], [-21.5, -39], [-20.5, -38.1], [-20.5, -35.6], [-25.6, -35.6], [-26.6, -36.6], [-26.6, -38]], label: 'Stairs' },
    { kind: 'stairs', ring: [[17.2, -38], [18.3, -39], [24.2, -39], [25.2, -38], [25.2, -36.6], [24.2, -35.6], [17.2, -35.6]], label: 'Stairs' },
    { kind: 'stairs', ring: [[17.2, -2.2], [24.2, -2.2], [25.2, -1.2], [25.2, 0.1], [24.2, 1.1], [17.2, 1.1]], label: 'Stairs' },
    { kind: 'stairs', ring: [[-2.9, 18], [0.5, 18], [0.5, 24.7], [-0.5, 25.7], [-1.9, 25.7], [-2.9, 24.7]], label: 'Stairs' },
    { kind: 'stairs', ring: [[-39.6, 19.3], [-38.6, 18.3], [-36.3, 18.3], [-36.3, 24.7], [-37.3, 25.7], [-38.6, 25.7], [-39.6, 24.7]], label: 'Stairs' },
    { kind: 'lift', ring: [[-30.9, -20.1], [-24.8, -20.1], [-24.8, -17.9], [-30.9, -17.9]], label: 'Elevators' },
    { kind: 'lift', ring: [[-20.7, -30], [-18.5, -30], [-18.5, -27.2], [-20.7, -27.2]] },
    { kind: 'washrooms', ring: [[-31, -17.7], [-24.8, -17.7], [-24.8, -10.7], [-29, -10.7], [-29, -14.5], [-31, -14.5]], label: 'Washrooms' },
    { kind: 'solid', ring: [[-18.4, -30.1], [-15.3, -30.1], [-15.3, -24.1], [-20.7, -24.1], [-20.7, -27.1], [-18.4, -27.1]] },
    { kind: 'solid', ring: [[-23.1, -20.2], [-21, -20.2], [-21, -16.1], [-23.1, -16.1]] },
    { kind: 'room', ring: [[-20.8, -19], [-16.8, -19], [-16.8, -16.2], [-20.8, -16.2]] },
    {
      kind: 'solid', label: 'Staff offices',
      ring: [
        [-20.5, -38], [-15.2, -38], [-15.2, -31.8], [15.4, -31.8], [15.4, -24], [13.1, -24], [13.1, -22], [15.4, -22], [15.4, -16.2], [-11.7, -16.2],
        [-11.7, -22.4], [-13.3, -24], [-15.2, -24], [-15.2, -30.2], [-20.5, -30.2],
      ],
    },
    { kind: 'shelves', ring: [[-15.2, -15.2], [-4, -15.2], [-4, -7.1], [-7.4, -7.1], [-12.6, -11], [-15.2, -11]], turn: 90 },
    { kind: 'shelves', ring: [[-3.5, -15.2], [3.6, -15.2], [3.6, -6.9], [-3.5, -6.9]], label: 'Stacks', turn: 90 },
    { kind: 'shelves', ring: [[4.2, -15.2], [11.2, -15.2], [11.2, -6.9], [4.2, -6.9]], turn: 90 },
    { kind: 'shelves', ring: [[11.9, -15.2], [15.1, -15.2], [15.1, -6.9], [11.9, -6.9]], turn: 90 },
    { kind: 'shelves', ring: [[-22.9, -2.8], [-16.6, -2.8], [-16.6, 15.8], [-22.9, 15.8]] },
    { kind: 'shelves', ring: [[-15.3, -2.7], [-7.6, -2.7], [-7.6, 4.3], [-15.3, 4.3]] },
    { kind: 'shelves', ring: [[-15.3, 4.9], [-7.6, 4.9], [-7.6, 12], [-15.3, 12]], label: 'Stacks' },
    { kind: 'shelves', ring: [[-15.3, 12.5], [-7.6, 12.5], [-7.6, 15.8], [-15.3, 15.8]] },
    { kind: 'solid', ring: [[-4.7, -4], [-3.8, -4], [-2.8, -3.1], [-2.8, 16.1], [-4.7, 16.1]] },
    { kind: 'solid', ring: [[-1.25, -4], [15.5, -4], [15.5, -2.1], [-1.25, -2.1]] },
    { kind: 'room', ring: [[-2.8, -2.1], [11.1, -2.1], [11.1, -0.9], [12.1, 0.2], [12.1, 8.3], [13.9, 8.3], [13.9, 14.5], [-2.8, 14.5]], label: 'Classrooms' },
    { kind: 'solid', ring: [[14.1, 0], [15.4, 0], [17.1, 1.2], [23.1, 1.2], [23.1, 23.7], [0.6, 23.7], [0.6, 17.6], [-0.5, 15.9], [-0.5, 14.7], [14.1, 14.7]] },
    { kind: 'room', ring: [[17.2, -35.4], [19.9, -35.4], [19.9, -2.4], [17.2, -2.4]], label: 'Accessible Education rooms' },
    { kind: 'room', ring: [[-36.1, 18], [-3.1, 18], [-3.1, 20.6], [-36.1, 20.6]], label: "Graduate students' rooms" },
  ],
  areas: [
    {
      id: 'window-tables', name: 'Tables at the windows', seating: 'tables', window: true, at: [-30.6, 8.5],
      pieces: [-10.6, -2.95, 4.7].flatMap(y => row(3, 0, 2.2, ['table', -31.4, y + 1.6, 0, 1.7, 0.95, 4])),
    },
    {
      id: 'inside-window', name: 'Tables one row in from the windows', seating: 'tables', at: [-26.8, 0.9],
      pieces: [-10.6, -2.95, 4.7].flatMap(y => row(2, 0, 2.6, ['table', -27.6, y + 2.5, 0, 1.7, 0.95, 4])),
    },
    {
      id: 'corner', name: 'Corner by the elevators', seating: 'tables', window: true,
      pieces: row(2, 0, 2.3, ['table', -37.5, -18.1, 0, 1.7, 0.95, 4]),
    },
    {
      id: 'outlet-wall', name: 'Tables along the wall with outlets', seating: 'tables', outlets: 'most',
      pieces: row(4, 1.97, 0, ['table', -13.8, -4.15, 90, 1.7, 0.95, 4]),
    },
    {
      id: 'middle-tables', name: 'Tables in the middle, by the stacks', seating: 'tables',
      pieces: [...row(3, 2.1, 0, ['table', -14.2, -7.6, 90, 1.7, 0.95, 4]), ...row(3, 2.1, 0, ['table', -22, -7.2, 90, 1.7, 0.95, 4])],
    },
    {
      id: 'classrooms-north', name: 'Tables north of the classrooms', seating: 'tables', outlets: 'most',
      pieces: row(8, 2, 0, ['table', 0.6, -4.92, 90, 1.7, 0.95, 4]),
    },
    {
      id: 'classrooms-west', name: 'Tables west of the classrooms', seating: 'tables', outlets: 'most',
      pieces: row(8, 0, 2.2, ['table', -5.6, -3.3, 0, 1.7, 0.95, 4]),
    },
  ],
  rooms: [
    { eid: 9358, ring: [[-20.8, -22.1], [-16.8, -22.1], [-16.8, -19.3], [-20.8, -19.3]], approx: true },
    { eid: 9360, ring: [[-32.4, -14.4], [-29.1, -14.4], [-29.1, -10.7], [-32.4, -10.7]], approx: true },
    { eid: 9361, ring: [[-23, -14.4], [-16.7, -14.4], [-16.7, -10.7], [-23, -10.7]], approx: true },
    { eid: 9362, ring: [[-32.4, 12.4], [-28.7, 12.4], [-28.7, 16], [-32.4, 16]], approx: true },
    { eid: 9363, ring: [[-28.5, 12.4], [-24.8, 12.4], [-24.8, 16], [-28.5, 16]], approx: true },
  ],
  marks: [],
  sources: [
    { name: "Western Libraries' space master plan, 2017", url: 'https://www.lib.uwo.ca/files/spacemasterplan/spacemasterplan.pdf' },
    { name: "Weldon's study space page, with photos", url: 'https://www.lib.uwo.ca/weldon/studyspace.html' },
    { name: "Weldon's self-guided tour, 2026", url: 'https://www.lib.uwo.ca/files/weldon/self-guided-tour.pdf' },
  ],
};
