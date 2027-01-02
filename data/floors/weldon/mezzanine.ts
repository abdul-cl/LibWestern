import { row } from '@/lib/floors/pieces';
import type { FloorPlan } from '@/lib/floors/types';
import { MEZZANINE_WALLS } from './walls';

// Walls and most furniture from the architects' furniture plan; the group tables, booths and window seats from a newer print
// of it (Architectural Record), which matches the Libraries' photos. M5 to M2 are in the order of their numbers.
export const MEZZANINE: FloorPlan = {
  floor: 'Mezzanine',
  basis: 'furniture',
  outline: [
    [-14.9, -37.9], [-14.9, -24], [15.9, -24], [15.9, -23.1], [22, -23.1], [22, -25.7], [29.1, -25.7], [29.1, -17.8], [27.1, -17.8], [27.1, -5.1],
    [22, -5.1], [22, -2.1], [25.4, -2.1], [25.4, 1.2], [18.3, 1.2], [18.3, -14.8], [-15.4, -14.8], [-15.4, 6.4], [-9.8, 6.4], [-8.8, 8.7],
    [-9.8, 11.2], [-15.4, 11.2], [-15.4, 16.2], [-34.5, 16.2], [-34.5, -14.2], [-38.6, -14.2], [-38.6, -19.8], [-32.9, -19.8], [-32.9, -22.6],
    [-23.4, -22.6], [-23.4, -35.5], [-20.2, -35.5], [-20.2, -37.9],
  ],
  walls: MEZZANINE_WALLS,
  blocks: [
    { kind: 'room', ring: [[-14.9, -23.9], [11.9, -23.9], [11.9, -20], [-14.9, -20]], label: 'Writing and research help' },
    { kind: 'washrooms', ring: [[12, -23.7], [15.7, -23.7], [15.7, -18], [12, -18]] },
    { kind: 'washrooms', ring: [[-38.5, -18.1], [-32.1, -18.1], [-32.1, -14.4], [-38.5, -14.4]] },
    { kind: 'washrooms', ring: [[-30.8, -17.4], [-24.6, -17.4], [-23.2, -17.4], [-19, -15.6], [-19, -14.4], [-30.8, -14.4]], label: 'Washrooms' },
    { kind: 'lift', ring: [[-30.8, -20.2], [-24.5, -20.2], [-24.5, -17.6], [-30.8, -17.6]] },
    { kind: 'lift', ring: [[-20.6, -30.1], [-18, -30.1], [-18, -27.2], [-20.6, -27.2]], label: 'Elevators' },
    { kind: 'solid', ring: [[-20.6, -27], [-18, -27], [-18, -30.1], [-15, -30.1], [-15, -22.3], [-20.6, -22.3]] },
    { kind: 'solid', ring: [[-30.6, -10.5], [-27.6, -10.5], [-27.6, -8], [-30.6, -8]] },
    { kind: 'stairs', ring: [[-15.3, 6.6], [-9.9, 6.6], [-9, 8.7], [-9.9, 11], [-15.3, 11]], label: 'Stairs down' },
    { kind: 'stairs', ring: [[20.3, -2], [25.3, -2], [25.3, 1.1], [20.3, 1.1]] },
    { kind: 'room', ring: [[22.1, -25.6], [29, -25.6], [29, -17.9], [22.1, -17.9]], label: 'Workshop Room' },
    { kind: 'room', ring: [[22, -12.8], [27, -12.8], [27, -5.2], [22, -5.2]], label: 'Relaxation Room' },
    { kind: 'shelves', ring: [[-29.2, -3.6], [-25.4, -3.6], [-25.4, -2.8], [-29.2, -2.8]] },
    { kind: 'shelves', ring: [[-22.9, -3.6], [-19.1, -3.6], [-19.1, -2.8], [-22.9, -2.8]] },
    { kind: 'shelves', ring: [[-29.2, 4.7], [-25.4, 4.7], [-25.4, 5.5], [-29.2, 5.5]] },
    { kind: 'shelves', ring: [[-22.9, 4.7], [-19.1, 4.7], [-19.1, 5.5], [-22.9, 5.5]] },
  ],
  areas: [
    {
      id: 'divided-tables', name: 'Divided tables', seating: 'tables', divided: true, outlets: 'most', counted: [0.08, 0.5, 0.57, 0.47],
      pieces: [
        ...row(3, 0, 3.45, ['table', -21.1, -12.55, 0, 4, 1.3, 8]), ...row(2, 0, 3.45, ['table', -26.4, -12.55, 0, 2, 1.3, 4]), ['table', -27.3, -5.65, 0, 4, 1.3, 8],
      ],
    },
    {
      id: 'group-tables', name: 'Group tables', seating: 'tables', outlets: 'most', counted: [0.28, 0.46, 0.53, 0.43],
      pieces: row(2, 0, 3.3, ['table', -21.2, -0.7, 0, 3.8, 1.25, 8], ['table', -27.5, -0.7, 0, 3.8, 1.25, 8]),
    },
    {
      id: 'couch-booths', name: 'Couch booths', seating: 'booths', outlets: 'most', counted: [0.07, 0.37, 0.38, 0.29],
      pieces: row(3, -3.5, 0, ['booth', -20.9, 7.6, 90, 1.95, 3, 4], ['booth', -20.9, 10, 90, 1, 3, 2]),
    },
    {
      id: 'window-tables', name: 'Window alcoves', seating: 'carrels', outlets: 'most', window: true, counted: [0.3, 0.51, 0.49, 0.45],
      pieces: [['bar', -33.9, -6.7, -90, 6.2, 0.7, 8], ['bar', -33.9, 1, -90, 6.2, 0.7, 8]],
    },
    {
      id: 'window-chairs', name: 'Lounge chairs facing the window', seating: 'lounge', outlets: 'most', window: true, counted: [0.18, 0.46, 0.44, 0.43],
      pieces: row(4, 0, 1.4, ['armchair', -32, 6.6, 90, 0.85, 0.8, 1]),
    },
    {
      id: 'corner', name: 'Corner by the washrooms', seating: 'lounge', outlets: 'most', window: true, counted: [0.32, 0.42, 0.5, 0.34],
      pieces: [['sofa', -33.7, -12.6, -90, 3, 0.8, 3]],
    },
    {
      id: 'railing', name: 'Counter over the Great Hall', seating: 'bar', outlets: 'most',
      pieces: [['bar', -15.9, -12.8, 90, 3, 0.5, 3], ['bar', -15.9, -6.8, 90, 6.2, 0.5, 6], ['bar', -15.9, 1.6, 90, 5.2, 0.5, 5], ['bar', -15.9, 6.5, 90, 3, 0.5, 3]],
    },
    {
      id: 'corridor-counters', name: 'Counters at the ends of the hall', seating: 'bar', outlets: 'most', counted: [0.04, 0.42, 0.42, 0.32],
      pieces: [['bar', -13.4, -15.2, 180, 3.4, 0.5, 3], ['bar', 15.1, -15.2, 180, 4.8, 0.5, 4]],
    },
    {
      id: 'corridor-couches', name: 'Couches by the help rooms', seating: 'bench', outlets: 'none', counted: [0.01, 0.03, 0.06, 0.04],
      pieces: row(3, 7.65, 0, ['sofa', -7.45, -15.4, 180, 7.1, 0.8, 5], ['chair', -10, -16.9, 0, 0.6, 0.6, 1], ['chair', -8.1, -16.9, 0, 0.6, 0.6, 1], ['chair', -6.7, -16.9, 0, 0.6, 0.6, 1], ['chair', -4.9, -16.9, 0, 0.6, 0.6, 1]),
    },
    {
      id: 'far-counter', name: 'Counter at the far side', seating: 'bar', outlets: 'most', draw: 'last',
      pieces: [['bar', 18.7, -11, -90, 6, 0.5, 6]],
    },
  ],
  rooms: [
    { eid: 23237, ring: [[-34.4, 12.4], [-30.8, 12.4], [-30.8, 16.1], [-34.4, 16.1]] },
    { eid: 22799, ring: [[-29.3, 12.4], [-25.9, 12.4], [-25.9, 16.1], [-29.3, 16.1]] },
    { eid: 22798, ring: [[-25.9, 12.4], [-22.4, 12.4], [-22.4, 16.1], [-25.9, 16.1]] },
    { eid: 22797, ring: [[-22.4, 12.4], [-19, 12.4], [-19, 16.1], [-22.4, 16.1]] },
    { eid: 22796, ring: [[-19, 12.4], [-15.6, 12.4], [-15.6, 16.1], [-19, 16.1]] },
    { eid: 23621, ring: [[-20.1, -37.8], [-15, -37.8], [-15, -30.4], [-20.1, -30.4]] },
  ],
  sources: [
    { name: "Perkins&Will's furniture plan (ArchDaily)", url: 'https://www.archdaily.com/1009755/weldon-library-revitalization-perkins-and-will' },
    { name: "Western Libraries' count of taken seats, spring 2022", url: 'https://www.lib.uwo.ca/files/research/Weldon%20Renovated%20Space%20Assessment%20Report.pdf' },
  ],
};
