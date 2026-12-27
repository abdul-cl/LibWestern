import { row } from '@/lib/floors/pieces';
import type { FloorPlan, Piece } from '@/lib/floors/types';
import { FOURTH_WALLS } from './walls';

// Walls and study zones from the 2017 plan, the tables at the glass and the carrels along one wall from photos. The other carrels are
// a guess that adds up to the published number. The west bay between y -10.6 and -3 was a graduate students' room in 2017.
const northCarrels = (xs: number[], turn: number): Piece[] => xs.flatMap(x => row(5, 0, 0.75, ['desk', x, -35.1, turn, 0.72, 0.6, 1]));
const westCarrels = (ys: number[], turn: number): Piece[] => ys.flatMap(y => row(5, 0.75, 0, ['desk', -35.9, y, turn, 0.72, 0.6, 1]));

export const FOURTH: FloorPlan = {
  floor: '4th',
  basis: 'plan',
  outline: [
    [-39.7, -25], [-38.7, -26.1], [-37.2, -26.1], [-36.2, -25], [-36.2, -22.75], [-23.4, -22.75], [-23.4, -35.5], [-25.6, -35.5], [-26.7, -36.6],
    [-26.7, -38], [-25.6, -39], [24.2, -39], [25.3, -38], [25.3, -36.6], [24.2, -35.5], [20, -35.5], [20, -2.3], [24.2, -2.3], [25.3, -1.2],
    [25.3, 0.1], [24.2, 1.2], [17.2, 1.2], [15.4, -0.6], [15.4, -4.9], [-5.9, -4.9], [-5.9, 16.1], [-0.6, 16.1], [0.6, 17.3], [0.6, 24.7],
    [-0.5, 25.8], [-1.9, 25.8], [-3, 24.7], [-3, 20.7], [-36.2, 20.7], [-36.2, 24.7], [-37.3, 25.8], [-38.6, 25.8], [-39.7, 24.7],
  ],
  walls: FOURTH_WALLS,
  blocks: [
    { kind: 'stairs', ring: [[-39.6, -25], [-38.7, -26], [-37.2, -26], [-36.3, -25], [-36.3, -20.6], [-37.2, -19.8], [-38.7, -19.8], [-39.6, -20.7]], label: 'Stairs' },
    { kind: 'stairs', ring: [[-25.6, -38.9], [-21.5, -38.9], [-20.5, -38], [-20.5, -36.6], [-21.5, -35.6], [-25.6, -35.6], [-26.6, -36.6], [-26.6, -38]], label: 'Stairs' },
    { kind: 'stairs', ring: [[17.2, -38], [18.2, -38.9], [24.2, -38.9], [25.2, -38], [25.2, -36.6], [24.2, -35.6], [17.2, -35.6]], label: 'Stairs' },
    { kind: 'stairs', ring: [[17.2, -2.2], [24.2, -2.2], [25.2, -1.2], [25.2, 0.1], [24.2, 1.1], [17.2, 1.1]], label: 'Stairs' },
    { kind: 'stairs', ring: [[-2.9, 18], [0.5, 18], [0.5, 24.7], [-0.5, 25.7], [-1.9, 25.7], [-2.9, 24.7]], label: 'Stairs' },
    { kind: 'stairs', ring: [[-39.6, 19.3], [-38.6, 18.3], [-36.3, 18.3], [-36.3, 24.7], [-37.3, 25.7], [-38.6, 25.7], [-39.6, 24.7]], label: 'Stairs' },
    { kind: 'lift', ring: [[-30.9, -20.1], [-24.8, -20.1], [-24.8, -17.9], [-30.9, -17.9]], label: 'Elevators' },
    { kind: 'lift', ring: [[-20.7, -30], [-18.5, -30], [-18.5, -27.2], [-20.7, -27.2]] },
    { kind: 'solid', ring: [[-31, -17.7], [-24.8, -17.7], [-24.8, -14.5], [-31, -14.5]] },
    { kind: 'solid', ring: [[-18.4, -30.1], [-15.3, -30.1], [-15.3, -24.1], [-20.7, -24.1], [-20.7, -27.1], [-18.4, -27.1]] },
    { kind: 'solid', ring: [[-23.1, -20.2], [-21, -20.2], [-21, -16.1], [-23.1, -16.1]] },
    { kind: 'solid', ring: [[-20.8, -19], [-16.8, -19], [-16.8, -16.2], [-20.8, -16.2]] },
    { kind: 'solid', ring: [[-13.1, -14.6], [-11.4, -14.6], [-11.4, -10.6], [-15.3, -10.6], [-15.3, -12.2], [-13.1, -12.2]] },
    { kind: 'solid', ring: [[-39.6, -20.6], [-38.7, -19.7], [-38.7, -14.6], [-39.6, -14.6]] },
    { kind: 'solid', ring: [[-20.4, -38.9], [-15.5, -38.9], [-15.5, -38], [-20.4, -38]] },
    { kind: 'shelves', ring: [[-14.9, -30.1], [15.1, -30.1], [15.1, -23.9], [-14.9, -23.9]], label: 'Stacks', turn: 90 },
    { kind: 'shelves', ring: [[-14.9, -22.4], [15.1, -22.4], [15.1, -16], [-14.9, -16]], turn: 90 },
    { kind: 'shelves', ring: [[-30.9, -14.2], [-24.7, -14.2], [-24.7, 16], [-30.9, 16]] },
    { kind: 'shelves', ring: [[-23.1, -14.2], [-16.7, -14.2], [-16.7, 15.8], [-23.1, 15.8]], label: 'Stacks' },
    { kind: 'void', ring: [[-11.3, -12.7], [15.3, -12.7], [15.3, -5], [-6, -5], [-6, 16], [-13.5, 16], [-13.5, -10.5], [-11.3, -10.5]], label: 'Open to the vault' },
    { kind: 'room', ring: [[17.2, -35.4], [19.9, -35.4], [19.9, -2.4], [17.2, -2.4]], label: "Graduate students' rooms" },
    { kind: 'room', ring: [[-36.1, 18], [-3.1, 18], [-3.1, 20.6], [-36.1, 20.6]], label: "Graduate students' rooms" },
  ],
  areas: [
    {
      id: 'glass-west', name: 'Tables at the glass, west side', seating: 'tables', outlets: 'most',
      pieces: [...[-8.15, -0.5, 7.15].flatMap(y => row(3, 0, 1.95, ['table', -14.55, y, 0, 1.9, 0.9, 4])), ['table', -14.55, 14.3, 0, 1.9, 0.9, 4]],
    },
    {
      id: 'glass-north', name: 'Tables at the glass, north side', seating: 'tables', outlets: 'most',
      pieces: [...[-9.55, -1.9, 5.75].flatMap(x => row(3, 1.95, 0, ['table', x, -13.7, 90, 1.9, 0.9, 4])), ['table', 13.4, -13.7, 90, 1.9, 0.9, 4]],
    },
    {
      id: 'north-bays', name: 'Carrels in the north bays', seating: 'carrels',
      pieces: [...northCarrels([-14.8, -10.95, -7.35, -3.3, 0.35, 4.35, 8, 12], -90), ...northCarrels([-11.95, -7.95, -4.3, -0.25, 3.35, 7.4, 11, 14.8], 90)],
    },
    {
      id: 'north-wall', name: 'Carrels along the north outer wall', seating: 'carrels',
      pieces: row(12, 2.5, 0, ...row(3, 0, 0.72, ['desk', -14.05, -38.35, 90, 0.7, 0.6, 1], ['desk', -13.45, -38.35, -90, 0.7, 0.6, 1])),
    },
    {
      id: 'west-bays', name: 'Carrels in the west bays', seating: 'carrels', at: [-34.3, -6.6],
      pieces: [...westCarrels([-13.9, -10.15, -6.55, -2.5, 1.1, 5.15, 8.75, 12.85], 0), ...westCarrels([-11.15, -7.15, -3.5, 0.5, 4.15, 8.15, 11.85, 15.65], 180)],
    },
    {
      id: 'west-wall', name: 'Carrels along the west outer wall', seating: 'carrels', at: [-36, 6.7],
      pieces: row(12, 0, 2.5, ...row(3, 0.72, 0, ['desk', -39.05, -13.15, 180, 0.7, 0.6, 1], ['desk', -39.05, -12.55, 0, 0.7, 0.6, 1])),
    },
    {
      id: 'west-corner', name: 'Corner by the elevators', seating: 'tables', window: true,
      pieces: [...row(2, 0, 2.05, ['table', -37.4, -18, 0, 1.9, 0.9, 4], ['table', -34.6, -18, 0, 1.9, 0.9, 4]), ...row(2, 2, 0, ['table', -34.75, -21.5, 90, 1.9, 0.9, 4])],
    },
    {
      id: 'north-corner', name: 'Corner by the north stairs', seating: 'tables', window: true,
      pieces: [...row(3, 0, 2, ['table', -16.6, -36.6, 0, 1.9, 0.9, 4]), ...row(2, 0, 2, ['table', -19.2, -34.6, 0, 1.9, 0.9, 4]), ['table', -22.2, -34, 0, 1.9, 0.9, 4]],
    },
  ],
  rooms: [{ eid: 34299, ring: [[-20.8, -22.1], [-16.8, -22.1], [-16.8, -19.3], [-20.8, -19.3]] }],
  marks: [],
  sources: [
    { name: "Western Libraries' space master plan, 2017", url: 'https://www.lib.uwo.ca/files/spacemasterplan/spacemasterplan.pdf' },
    { name: "Weldon's study space page, with photos", url: 'https://www.lib.uwo.ca/weldon/studyspace.html' },
    { name: "Weldon's self-guided tour, 2026", url: 'https://www.lib.uwo.ca/files/weldon/self-guided-tour.pdf' },
  ],
};
