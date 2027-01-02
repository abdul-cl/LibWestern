import { row } from '@/lib/floors/pieces';
import type { FloorPlan, XY } from '@/lib/floors/types';
import { THIRD_WALLS } from './walls';

// Walls and study zones from the 2017 plan, the north alcoves' furniture from a photo. How the corners and the vault are set up is a
// guess: a student's blog says the floor has one part with big tables and one with long counters and cubicles.
const VAULT: XY[] = [[-11.1, -14.4], [15.2, -14.4], [15.2, -6.9], [-7.6, -6.9], [-7.6, 16], [-15.1, 16], [-15.1, -10.5], [-11.1, -10.5]];

export const THIRD: FloorPlan = {
  floor: '3rd',
  basis: 'plan',
  outline: [
    [-39.7, -25], [-38.7, -26.1], [-37.2, -26.1], [-36.2, -25], [-36.2, -22.75], [-23.4, -22.75], [-23.4, -35.5], [-25.6, -35.5], [-26.7, -36.6],
    [-26.7, -38], [-25.6, -39.1], [-21.5, -39.1], [-20.4, -38.1], [-15.2, -38.1], [-15.2, -33.8], [15.4, -33.8], [15.4, -38.1], [17.2, -38.1],
    [18.3, -39.1], [24.2, -39.1], [25.3, -38], [25.3, -36.6], [24.2, -35.5], [20, -35.5], [20, -2.3], [24.2, -2.3], [25.3, -1.2], [25.3, 0.1],
    [24.2, 1.2], [17.2, 1.2], [15.4, -0.6], [15.4, -3.9], [-4.6, -3.9], [-4.6, 16.1], [-0.6, 16.1], [0.6, 17.3], [0.6, 24.7], [-0.5, 25.8],
    [-1.9, 25.8], [-3, 24.7], [-3, 20.7], [-36.2, 20.7], [-36.2, 24.7], [-37.3, 25.8], [-38.6, 25.8], [-39.7, 24.7], [-39.7, 19.3], [-38.6, 18.2],
    [-38.6, 16.1], [-34.5, 16.1], [-34.5, -14.5], [-38.7, -14.5], [-38.7, -19.7], [-39.7, -20.8],
  ],
  walls: THIRD_WALLS,
  blocks: [
    { kind: 'stairs', ring: [[-39.6, -25], [-38.7, -26], [-37.2, -26], [-36.3, -25], [-36.3, -20.6], [-37.2, -19.8], [-38.7, -19.8], [-39.6, -20.7]], label: 'Stairs' },
    { kind: 'stairs', ring: [[-25.6, -39], [-21.5, -39], [-20.5, -38.1], [-20.5, -36.6], [-21.5, -35.6], [-25.6, -35.6], [-26.6, -36.6], [-26.6, -38]], label: 'Stairs' },
    { kind: 'stairs', ring: [[17.2, -38], [18.3, -39], [24.2, -39], [25.2, -38], [25.2, -36.6], [24.2, -35.6], [17.2, -35.6]], label: 'Stairs' },
    { kind: 'stairs', ring: [[17.2, -2.2], [24.2, -2.2], [25.2, -1.2], [25.2, 0.1], [24.2, 1.1], [17.2, 1.1]], label: 'Stairs' },
    { kind: 'stairs', ring: [[-2.9, 18], [0.5, 18], [0.5, 24.7], [-0.5, 25.7], [-1.9, 25.7], [-2.9, 24.7]], label: 'Stairs' },
    { kind: 'stairs', ring: [[-39.6, 19.3], [-38.6, 18.3], [-36.3, 18.3], [-36.3, 24.7], [-37.3, 25.7], [-38.6, 25.7], [-39.6, 24.7]], label: 'Stairs' },
    { kind: 'lift', ring: [[-30.9, -20.1], [-24.8, -20.1], [-24.8, -17.9], [-30.9, -17.9]], label: 'Elevators' },
    { kind: 'lift', ring: [[-20.7, -30], [-18.5, -30], [-18.5, -27.2], [-20.7, -27.2]] },
    { kind: 'solid', ring: [[-31, -17.7], [-24.8, -17.7], [-24.8, -14.5], [-31, -14.5]] },
    { kind: 'solid', ring: [[-18.4, -30.1], [-15.3, -30.1], [-15.3, -24.1], [-20.7, -24.1], [-20.7, -27.1], [-18.4, -27.1]] },
    { kind: 'solid', ring: [[-23.1, -20.2], [-21, -20.2], [-21, -16.1], [-23.1, -16.1]] },
    { kind: 'solid', ring: [[-20.8, -19], [-16.8, -19], [-16.8, -16.2], [-20.8, -16.2]] },
    { kind: 'solid', ring: [[-13, -14.6], [-11.3, -14.6], [-11.3, -10.6], [-15.2, -10.6], [-15.2, -12.2], [-13, -12.2]] },
    { kind: 'shelves', ring: [[-14.9, -30.1], [15.1, -30.1], [15.1, -23.9], [-14.9, -23.9]], label: 'Stacks', turn: 90 },
    { kind: 'shelves', ring: [[-14.9, -22.4], [15.1, -22.4], [15.1, -16], [-14.9, -16]], turn: 90 },
    { kind: 'shelves', ring: [[-30.9, -14.2], [-24.7, -14.2], [-24.7, 16], [-30.9, 16]] },
    { kind: 'shelves', ring: [[-23.1, -14.2], [-16.7, -14.2], [-16.7, 15.8], [-23.1, 15.8]], label: 'Stacks' },
    { kind: 'void', ring: [[-7.4, -6.7], [15.3, -6.7], [15.3, -4], [-4.7, -4], [-4.7, 16], [-7.4, 16]] },
    { kind: 'room', ring: [[17.2, -35.4], [19.9, -35.4], [19.9, -2.4], [17.2, -2.4]], label: "Graduate students' rooms" },
    { kind: 'room', ring: [[-36.1, 18], [-3.1, 18], [-3.1, 20.6], [-36.1, 20.6]], label: "Graduate students' rooms" },
  ],
  areas: [
    {
      id: 'north-tables', name: 'Divided tables at the north windows', seating: 'tables', divided: true, outlets: 'most', window: true, at: [0.15, -31.9],
      pieces: row(3, 7.65, 0, ['table', -7.5, -32.6, 90, 1.95, 1.1, 4]),
    },
    {
      id: 'north-carrels', name: 'Carrels between the north windows', seating: 'carrels', window: true, at: [4, -34.6],
      pieces: [
        ...[-14.65, -10.8, -3.15, 4.5, 12.2].flatMap(x => row(2, 0, 1, ['desk', x, -33.15, -90, 0.95, 0.65, 1])),
        ...[-11.85, -4.2, 3.45, 11.15, 14.9].flatMap(x => row(2, 0, 1, ['desk', x, -33.15, 90, 0.95, 0.65, 1])),
      ],
    },
    {
      id: 'west-tables', name: 'Divided tables at the west windows', seating: 'tables', divided: true, window: true, at: [-32, 8.5],
      pieces: [-6.85, 0.8, 8.5].flatMap(y => row(2, 0, 2.1, ['table', -33.3, y - 1.05, 0, 1.95, 1.1, 4])),
    },
    {
      id: 'west-carrels', name: 'Carrels between the west windows', seating: 'carrels', window: true, at: [-32, -3],
      pieces: [
        ...[-13.8, -10.1, -2.45, 5.25, 12.95].flatMap(y => row(2, 1, 0, ['desk', -33.75, y, 0, 0.95, 0.65, 1])),
        ...[-11.2, -3.55, 4.1, 11.8, 15.6].flatMap(y => row(2, 1, 0, ['desk', -33.75, y, 180, 0.95, 0.65, 1])),
      ],
    },
    {
      id: 'west-corner', name: 'Corner by the elevators', seating: 'tables', window: true,
      pieces: [...row(2, 0, 2.15, ['table', -37.3, -18, 0, 1.95, 1.1, 4], ['table', -34.6, -18, 0, 1.95, 1.1, 4]), ...row(2, 2.1, 0, ['table', -34.8, -21.5, 90, 1.95, 1.1, 4])],
    },
    {
      id: 'north-corner', name: 'Corner by the north stairs', seating: 'tables', window: true,
      pieces: [...row(3, 0, 2.1, ['table', -16.4, -36.9, 0, 1.95, 1.1, 4]), ...row(2, 0, 2.1, ['table', -19, -34.8, 0, 1.95, 1.1, 4]), ['table', -22.1, -33.9, 0, 1.95, 1.1, 4]],
    },
    {
      id: 'vault-tables', name: 'Big tables in the vault', seating: 'tables', noise: 'social', room: VAULT, at: [0.15, -11.5],
      pieces: [
        ...row(3, 2.2, 0, ['table', -9.4, -11.5, 90, 3.5, 0.95, 8]), ...row(3, 2.35, 0, ['table', -2.2, -11.5, 90, 3.5, 0.95, 8]),
        ...row(3, 2.35, 0, ['table', 5.5, -11.5, 90, 3.5, 0.95, 8]), ...row(2, 0, 2.1, ['table', 13.55, -12.6, 0, 2.4, 1, 6]),
      ],
    },
    {
      id: 'vault-counters', name: 'Long counters in the vault', seating: 'tables', noise: 'social', room: VAULT, at: [-11.4, 0.8],
      pieces: row(3, 0, 7.65, ['table', -11.9, -6.85, 0, 4.3, 1.1, 12]),
    },
    {
      id: 'vault-cubicles', name: 'Cubicles in the vault', seating: 'carrels', noise: 'social', room: VAULT, at: [-11.9, 14.2],
      pieces: [
        ...row(6, 0.72, 0, ['desk', -14.6, -10.15, 0, 0.7, 0.6, 1]), ...[-2.5, 5.2, 12.8].flatMap(y => row(6, 0.72, 0, ['desk', -13.7, y, 0, 0.7, 0.6, 1])),
        ...[-3.5, 4.15, 11.8, 15.65].flatMap(y => row(6, 0.72, 0, ['desk', -13.7, y, 180, 0.7, 0.6, 1])),
      ],
    },
  ],
  rooms: [{ eid: 34298, ring: [[-20.8, -22.1], [-16.8, -22.1], [-16.8, -19.3], [-20.8, -19.3]] }],
  marks: [{ at: [-15.15, -8.65], label: 'Doors to the vault' }],
  sources: [
    { name: "Western Libraries' space master plan, 2017", url: 'https://www.lib.uwo.ca/files/spacemasterplan/spacemasterplan.pdf' },
    { name: "Weldon's study space page, with photos", url: 'https://www.lib.uwo.ca/weldon/studyspace.html' },
    { name: "Weldon's self-guided tour, 2026", url: 'https://www.lib.uwo.ca/files/weldon/self-guided-tour.pdf' },
    { name: 'A student on the study spots on campus, 2024', url: 'https://www.uwo.ca/se/thrive/blog/2024/my-top-5-study-spots-on-campus.html' },
  ],
};
