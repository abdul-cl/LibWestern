import { fill, row } from '@/lib/floors/pieces';
import type { FloorPlan, Piece } from '@/lib/floors/types';
import { MAIN_WALLS } from './walls';

// Drawn from the architects' furniture plan of the 2023 renovation (they call this floor "Ground Floor"). The Silent Study
// Room opened after it was drawn, in December 2024: its place and its 90 seats are published, how they stand is not.
export const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'furniture',
  outline: [
    [-15, -38], [-15, -30.3], [15.4, -30.3], [15.4, -24.8], [21.4, -24.8], [21.4, -23.8], [28.6, -23.8], [28.6, -18.2], [26.8, -18.2], [26.8, -9.4],
    [47.1, -9.4], [47.1, 2.1], [51.7, 2.1], [51.7, 9.3], [55.1, 9.3], [60.5, 3.9], [69.8, 13], [60.5, 22.1], [56.4, 18], [47.2, 27.1],
    [51.5, 31.3], [42.2, 40.4], [33.1, 31.3], [30.7, 33.7], [40, 42.6], [30.8, 51.8], [26.7, 47.7], [17.6, 56.7], [21.9, 61], [12.5, 70.3],
    [3.5, 61], [9, 55.3], [9, 52.1], [1.9, 52.1], [1.9, 47.5], [-10, 47.5], [-10, 35.3], [-30, 35.3], [-30, 20.6], [-36.3, 20.6],
    [-36.3, -14.8], [-39.4, -14.8], [-39.4, -18.5], [-32.7, -18.5], [-32.7, -22.9], [-23.2, -22.9], [-23.2, -32.4], [-20.6, -32.4], [-20.6, -38],
  ],
  walls: MAIN_WALLS,
  blocks: [
    { kind: 'room', ring: [[-15, -30.2], [6.5, -30.2], [6.5, -20], [4.6, -20], [4.6, -19.1], [-13.3, -19.1], [-13.3, -20], [-15, -20]], label: 'Community Room' },
    { kind: 'desk', ring: [[-4.8, -7.6], [1.7, -7.6], [1.7, -2.4], [-4.8, -2.4]], label: 'Info Desk' },
    { kind: 'cafe', ring: [[15.4, -19.6], [21.3, -19.6], [21.3, -16], [15.4, -16]], label: 'Chatime' },
    { kind: 'desk', ring: [[2, 22.5], [17.3, 22.5], [17.3, 30.6], [2, 30.6]], label: 'Printers and holds' },
    { kind: 'stairs', ring: [[9.3, -12.2], [13.6, -12.2], [13.6, 5.8], [9.3, 5.8]], label: 'Stairs down' },
    { kind: 'stairs', ring: [[-16.2, 5.7], [-9.8, 5.7], [-8.8, 8], [-9.8, 10.6], [-13.6, 10.6], [-13.6, 8.3], [-16.2, 8.3]], label: 'Stairs up' },
    { kind: 'lift', ring: [[-20.7, -30.3], [-18.2, -30.3], [-18.2, -27.2], [-20.7, -27.2]], label: 'Elevators' },
    { kind: 'lift', ring: [[28.4, 22.5], [31.4, 22.5], [31.4, 25], [28.4, 25]] },
    { kind: 'washrooms', ring: [[22, 22.4], [28.4, 22.4], [28.4, 25], [31.4, 25], [31.4, 22.4], [36.2, 22.4], [36.2, 25.2], [24.5, 36.9], [22, 36.9]], label: 'Washrooms' },
    { kind: 'void', ring: [[38.8, 9.4], [45.7, 9.4], [45.7, 16.5], [38.8, 16.5]] },
    { kind: 'void', ring: [[9, 39.2], [16, 39.2], [16, 46.2], [9, 46.2]] },
    { kind: 'room', ring: [[51.7, 9.4], [55.1, 9.4], [60.5, 3.9], [69.8, 13], [60.5, 22.1], [54.9, 16.6], [51.7, 16.6]], label: 'Pride Library' },
    { kind: 'room', ring: [[38.6, 22.2], [42.1, 22.2], [46, 22.2], [46, 25.8], [51.5, 31.3], [42.2, 40.4], [33.1, 31.3], [38.6, 25.8]], label: 'Accessibility Lab' },
    { kind: 'solid', ring: [[-39.4, -18.5], [-32, -18.5], [-32, -14.8], [-39.4, -14.8]] },
    { kind: 'solid', ring: [[-30.7, -20.5], [-24.8, -20.5], [-18.1, -14.9], [-18.1, -5], [-36.3, -5], [-36.3, -14.8], [-30.7, -14.8]] },
    { kind: 'solid', ring: [[-36.3, 15.7], [-7.6, 15.7], [-7.6, 20.4], [0.4, 20.4], [0.4, 30.5], [1.8, 30.5], [1.8, 47.5], [-10, 47.5], [-10, 35.3], [-30, 35.3], [-30, 20.6], [-36.3, 20.6]], label: 'Archives' },
    { kind: 'solid', ring: [[15.4, -24.7], [28.6, -24.7], [28.6, -18.2], [21.4, -18.2], [21.4, -19.7], [15.4, -19.7]] },
    { kind: 'solid', ring: [[20, -4.4], [24.2, -10.2], [26.8, -10.2], [26.8, -8.7], [30, -8.7], [30, 0.9], [20, 0.9]] },
  ],
  areas: [
    {
      id: 'long-tables', name: 'Long tables behind the Info Desk', seating: 'tables', outlets: 'most', counted: [0.05, 0.52, 0.52, 0.37],
      pieces: row(4, 0, 3.78, ['table', -4.65, -0.3, 0, 4.25, 1.5, 6], ['table', 1.55, -0.3, 0, 4.25, 1.5, 6]),
    },
    {
      id: 'armchairs', name: 'Green armchairs', seating: 'lounge', outlets: 'none', counted: [0.09, 0.59, 0.47, 0.34],
      pieces: row(4, 0, 4.35, ['armchair', -11.8, -11, 0, 0.9, 0.8, 1], ['armchair', -9.9, -11, 0, 0.9, 0.8, 1], ['armchair', -11.8, -9.05, 180, 0.9, 0.8, 1], ['armchair', -9.9, -9.05, 180, 0.9, 0.8, 1]),
    },
    {
      id: 'stair-booths', name: 'Booths by the wooden stairs', seating: 'booths', counted: [0.12, 0.46, 0.41, 0.28],
      pieces: [-12.2, -9.75, -4.6, -2.15, 3.05, 10.7].map(y => ['booth', -15.3, y, 0, 1.6, 2.1, 4]),
    },
    {
      id: 'pillar-booths', name: 'Booths by the Community Room', seating: 'booths',
      pieces: [-12.6, -10.25, -5, -2.7, 2.6, 4.95].map(x => ['booth', x, -14.85, 90, 1.6, 2.1, 4]),
    },
    {
      id: 'benches', name: 'Benches by the Info Desk', seating: 'bench', outlets: 'none', counted: [0.01, 0.03, 0.02, 0.05],
      pieces: row(2, 6.1, 0, ['sofa', -5, -11.25, 180, 3.6, 0.75, 2], ['sofa', -5, -10.5, 0, 3.6, 0.75, 2]),
    },
    {
      id: 'archives-chairs', name: 'Lounge chairs by the Archives', seating: 'lounge', outlets: 'most', counted: [0.24, 0.86, 0.7, 0.71],
      pieces: row(6, 1.95, 0, ['armchair', -18.2, 15.1, 180, 0.9, 0.8, 1]),
    },
    {
      id: 'archives-tables', name: 'Booths by the Archives', seating: 'booths', outlets: 'none', counted: [0.04, 0.26, 0.26, 0.15],
      pieces: row(3, 1.7, 0, ['booth', -3.1, 17, 0, 1.55, 2, 4]),
    },
    {
      id: 'reading-corner', name: 'Reading Corner couches', seating: 'lounge', outlets: 'none', counted: [0.01, 0.14, 0.18, 0.14],
      pieces: [
        ['sofa', 14.95, 11.8, 90, 6.8, 0.9, 6], ['sofa', 9.05, 12.4, -90, 4.4, 0.85, 3], ['sofa', 10.4, 14.85, 180, 1.8, 0.85, 1],
        ['armchair', 9.75, 9.15, -30, 0.8, 0.8, 1], ['armchair', 12.15, 8.85, 0, 0.8, 0.8, 1],
      ],
    },
    {
      id: 'silent-room', name: 'Silent Study Room', seating: 'carrels', outlets: 'most', window: true, noise: 'silent', note: 'How its desks stand is our guess',
      room: [[-36, -4.8], [-19.2, -4.8], [-19.2, 15.4], [-36, 15.4]],
      pieces: [
        ...fill([[-32.4, -4.3], [-19.8, -4.3], [-19.8, 14.8], [-32.4, 14.8]], 'carrels', 76),
        ...row(14, 0, -1.36, ['armchair', -34.6, 14, 90, 0.8, 0.8, 1]),
      ],
    },
    {
      id: 'cafe-tables', name: 'Chatime tables', seating: 'tables',
      pieces: [
        ['round', 19.9, -9.9, 0, 0.8, 0.8, 3], ['round', 21.8, -9.2, 60, 0.8, 0.8, 3], ['round', 18.6, -8.1, 20, 0.8, 0.8, 3], ['round', 20.9, -7.6, 40, 0.8, 0.8, 3],
        ['round', 19.8, -6, 0, 0.8, 0.8, 3], ['round', 24.6, -15, 30, 0.8, 0.8, 3], ['sofa', 25.9, -12.2, 90, 3.6, 0.8, 3], ['bar', 14.1, -11.5, -90, 2.4, 0.4, 3],
      ],
    },
    {
      id: 'spencer-tables', name: 'Long tables in the Spencer Room', seating: 'tables',
      pieces: row(3, 0, 3.78, ['table', 35.05, -5.8, 0, 4.25, 1.55, 6], ['table', 42.2, -5.8, 0, 4.25, 1.55, 6]),
    },
    {
      id: 'spencer-booths', name: 'Booths in the Spencer Room', seating: 'booths',
      pieces: [3.3, 8.15, 10.5, 15.3].flatMap((y): Piece[] => [['booth', 25.15, y, 0, 1.5, 1.9, 4], ['booth', 27.2, y, 0, 0.8, 1.9, 2], ['booth', 28.9, y, 0, 1.5, 1.9, 4]]),
    },
    {
      id: 'spencer-skylight', name: 'Tables round the Spencer Room skylight', seating: 'tables', window: true,
      pieces: [
        ['table', 35.95, 11.2, 0, 4.25, 1.55, 6], ['table', 35.95, 14.65, 0, 4.25, 1.55, 6], ['table', 48.05, 11.2, 0, 3.1, 1.55, 4], ['table', 48.05, 14.6, 0, 3.1, 1.55, 4],
        ['table', 40.6, 7.4, 90, 3.1, 1.55, 4], ['table', 43.85, 7.4, 90, 3.1, 1.55, 4], ['table', 40.6, 18.5, 90, 3.1, 1.55, 4], ['table', 43.85, 18.5, 90, 3.1, 1.55, 4],
      ],
    },
    {
      id: 'spencer-armchairs', name: 'Armchairs in the Spencer Room', seating: 'lounge', window: true, at: [36.2, 7.4],
      pieces: [
        ...[6.6, 7.7, 18, 19.2].flatMap((y): Piece[] => [['armchair', 34.5, y, -90, 0.8, 0.8, 1], ['armchair', 37.9, y, 90, 0.8, 0.8, 1], ['armchair', 46.5, y, -90, 0.8, 0.8, 1]]),
        ...row(2, 1.1, 0, ['armchair', 35.6, 8.6, 180, 0.8, 0.8, 1], ['armchair', 35.6, 17.1, 0, 0.8, 0.8, 1], ['armchair', 47.75, 8.6, 180, 0.8, 0.8, 1], ['armchair', 47.75, 17.1, 0, 0.8, 0.8, 1]),
        ['armchair', 48.5, 3.1, -90, 0.8, 0.8, 1], ['armchair', 51, 3.1, 90, 0.8, 0.8, 1],
      ],
    },
    {
      id: 'spencer-window', name: 'Window lounge by the Pride Library', seating: 'lounge', window: true,
      pieces: [
        ['sofa', 53.65, 18.1, 45, 2.2, 0.9, 2], ['sofa', 47.3, 24.5, -135, 2.2, 0.9, 2], ['round', 50.5, 21.2, 0, 1.2, 1.2, 4],
        ['chair', 51.9, 18.8, 0, 0.6, 0.6, 1], ['chair', 52.9, 19.8, 0, 0.6, 0.6, 1], ['chair', 48.4, 22.5, 0, 0.6, 0.6, 1], ['chair', 49.2, 23.4, 0, 0.6, 0.6, 1],
      ],
    },
    {
      id: 'back-tables', name: 'Tables round the back skylight', seating: 'tables', window: true,
      pieces: [
        ['table', 10.85, 36.3, 90, 4.25, 1.55, 6], ['table', 14.25, 36.3, 90, 4.25, 1.55, 6], ['table', 6.85, 41, 0, 3.05, 1.55, 4], ['table', 18.1, 41, 0, 3.05, 1.55, 4],
        ['table', 6.85, 44.3, 0, 3.05, 1.55, 4], ['table', 18.1, 44.3, 0, 3.05, 1.55, 4], ['table', 10.85, 48.2, 90, 3.05, 1.55, 4], ['table', 14.1, 48.2, 90, 3.05, 1.55, 4],
      ],
    },
    {
      id: 'back-armchairs', name: 'Armchairs behind the printers', seating: 'lounge', at: [3.4, 41],
      pieces: [
        ...row(5, 0, 1.7, ['armchair', 2.4, 37, -90, 0.8, 0.8, 1]), ['armchair', 2.6, 48.6, 0, 0.8, 0.8, 1], ['armchair', 2.6, 51.2, 180, 0.8, 0.8, 1],
        ...row(3, 0.75, 0, ['chair', 6.2, 35.6, 0, 0.6, 0.6, 1], ['chair', 17.4, 35.6, 0, 0.6, 0.6, 1]),
        ['armchair', 5.65, 38.3, -90, 0.8, 0.8, 1], ['armchair', 8.1, 38.3, 90, 0.8, 0.8, 1], ['armchair', 16.7, 38.3, -90, 0.8, 0.8, 1], ['armchair', 19.2, 38.3, 90, 0.8, 0.8, 1],
        ...row(2, 1.15, 0, ['armchair', 5.9, 46.8, 0, 0.8, 0.8, 1], ['armchair', 17.9, 46.8, 0, 0.8, 0.8, 1]),
        ...row(2, 0, 1.1, ['armchair', 8.2, 47.7, 90, 0.8, 0.8, 1], ['armchair', 16.7, 47.7, -90, 0.8, 0.8, 1]),
      ],
    },
    {
      id: 'back-window', name: 'Window lounge at the back', seating: 'lounge', window: true,
      pieces: [
        ['sofa', 23.8, 47.95, 45, 2.2, 0.9, 2], ['sofa', 17.85, 53.9, -135, 2.2, 0.9, 2], ['round', 20.8, 51, 0, 1.2, 1.2, 4],
        ['chair', 21.7, 48.9, 0, 0.6, 0.6, 1], ['chair', 22.7, 49.8, 0, 0.6, 0.6, 1], ['chair', 18.7, 51.9, 0, 0.6, 0.6, 1], ['chair', 19.7, 52.9, 0, 0.6, 0.6, 1],
      ],
    },
    {
      id: 'east-pod', name: 'East window alcove', seating: 'tables', window: true, draw: 'last',
      pieces: [
        ['table', 28.85, 40.7, 0, 4.25, 1.55, 6], ['table', 28.85, 44.5, 0, 4.25, 1.55, 6], ['booth', 23.6, 40.2, 180, 1.8, 2, 4], ['booth', 23.6, 45.3, 0, 1.8, 2, 4],
        ['round', 28.9, 37.9, 90, 1, 1, 2], ['round', 33.55, 42.65, 0, 1, 1, 4], ['round', 28.9, 47.4, 90, 1, 1, 2],
      ],
    },
    {
      id: 'south-pod', name: 'South window alcove', seating: 'tables', window: true, draw: 'last',
      pieces: [
        ['table', 10.6, 58.9, 90, 4.25, 1.55, 6], ['table', 14.5, 58.9, 90, 4.25, 1.55, 6], ['booth', 10.1, 53.6, 90, 1.8, 2, 4], ['booth', 15.2, 53.6, -90, 1.8, 2, 4],
        ['round', 7.8, 59, 0, 1, 1, 2], ['round', 17.35, 59, 0, 1, 1, 2], ['round', 12.6, 63.7, 0, 1, 1, 4],
      ],
    },
  ],
  rooms: [],
  marks: [{ at: [11, -28.6], label: 'Main entrance' }],
  sources: [
    { name: "Perkins&Will's furniture plan (ArchDaily)", url: 'https://www.archdaily.com/1009755/weldon-library-revitalization-perkins-and-will' },
    { name: "Western Libraries' count of taken seats, spring 2022", url: 'https://www.lib.uwo.ca/files/research/Weldon%20Renovated%20Space%20Assessment%20Report.pdf' },
  ],
};
