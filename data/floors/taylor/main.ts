import { row } from '@/lib/floors/pieces';
import type { FloorPlan, Piece } from '@/lib/floors/types';
import { MAIN_WALLS, OUTLINE } from './walls';

// Walls and rooms from the 2017 plan; tables, comfy chairs and booths placed from the Libraries' photos. Guessed: the number of high-back
// booths, the seats in the window corners and outside the study rooms, where the computers are, and the order of rooms 156 to 160.
export const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'plan',
  outline: OUTLINE,
  walls: MAIN_WALLS,
  blocks: [
    { kind: 'stairs', ring: [[-20.7, -20.6], [-17.8, -20.6], [-17.8, -14.6], [-20.7, -14.6]] },
    { kind: 'stairs', ring: [[-20.7, 14.6], [-17.8, 14.6], [-17.8, 20.6], [-20.7, 20.6]] },
    { kind: 'solid', ring: [[-17.8, -20.6], [12.7, -20.6], [12.7, -8.4], [7.1, -8.4], [7.1, -12], [-17.8, -12]], label: 'Staff' },
    { kind: 'solid', ring: [[12.7, -20.6], [20.5, -20.6], [20.5, -17.3], [12.7, -17.3]] },
    { kind: 'washrooms', ring: [[15.1, -17], [20.5, -17], [20.5, -8.2], [15.1, -8.2]], label: 'Washrooms' },
    { kind: 'desk', ring: [[15.3, -8], [20.4, -8], [20.4, -2.8], [15.3, -2.8]], label: 'Info Desk' },
    { kind: 'room', ring: [[2.9, -11.9], [7.1, -11.9], [7.1, -8.4], [2.9, -8.4]], label: 'Media room F' },
    { kind: 'desk', ring: [[13.5, 5.2], [15.2, 5.2], [15.2, 11.5], [13.5, 11.5]] },
    { kind: 'lift', ring: [[15.4, 5.3], [18.1, 5.3], [18.1, 11.5], [15.4, 11.5]], label: 'Elevators' },
    { kind: 'solid', ring: [[13.6, 11.7], [18, 11.7], [18, 15.3], [13.6, 15.3]] },
    { kind: 'stairs', ring: [[12.2, 15.6], [20.5, 15.6], [20.5, 20.6], [12.2, 20.6]], label: 'Stairs' },
    { kind: 'room', ring: [[-1.2, 8.4], [8.8, 8.4], [8.8, 18.3], [8.6, 18.3], [8.6, 20.6], [-1.2, 20.6]], label: 'Kellogg Room' },
    { kind: 'solid', ring: [[8.7, 18.4], [12.1, 18.4], [12.1, 20.6], [8.7, 20.6]] },
    { kind: 'solid', ring: [[-17.7, 17.1], [-15.8, 17.1], [-15.8, 20.6], [-17.7, 20.6]] },
  ],
  areas: [
    {
      id: 'media-tables', name: 'Tables by the media rooms', seating: 'tables',
      pieces: [1.7, -1.2, -4.3, -7.4, -10.5, -13.6, -16.6].flatMap((x): Piece[] => [['table', x, -5.5, 90, 1.85, 1, 4], ['table', x, -2.7, 90, 1.85, 1, 4]]),
    },
    {
      id: 'middle-tables', name: 'Tables in the middle', seating: 'tables',
      pieces: [4.7, 1.7, -1.2, -4.3, -7.4, -10.5, -13.6, -16.6].flatMap((x): Piece[] => [['table', x, 2.5, 90, 1.85, 1, 4], ['table', x, 5.1, 90, 1.85, 1, 4]]),
    },
    {
      id: 'comfy-chairs', name: 'Comfy chairs near the entrance', seating: 'lounge',
      pieces: [
        ['sofa', 6.45, -3.3, 90, 1.4, 0.75, 2], ['sofa', 6.6, -4.9, 90, 1.4, 0.75, 2], ['sofa', 3.3, -3.3, -90, 1.4, 0.75, 2], ['sofa', 3.15, -4.9, -90, 1.4, 0.75, 2],
        ['sofa', 4.7, -6.9, 0, 1.4, 0.75, 2], ['armchair', 3.3, -6.7, -20, 0.8, 0.75, 1], ['armchair', 6.3, -6.7, 30, 0.8, 0.75, 1], ['armchair', 4.4, -2, 180, 0.8, 0.75, 1],
        ['sofa', 7.05, 0.85, 0, 2, 0.8, 3], ['sofa', 8.4, 3.4, 90, 1.4, 0.75, 2], ['sofa', 8.4, 5.1, 90, 1.4, 0.75, 2], ['armchair', 7, 6, 180, 0.8, 0.75, 1],
      ],
    },
    {
      id: 'window-booths', name: 'Booths by the small windows', seating: 'booths', window: true, at: [-23.7, -5],
      pieces: [
        ['booth', -22.98, -6.1, 25, 1.7, 2.2, 4], ['booth', -23.76, -3.76, 15, 1.7, 2.2, 4], ['booth', -24.15, -1.27, 5, 1.7, 2.2, 4],
        ['booth', -24.15, 1.27, -5, 1.7, 2.2, 4], ['booth', -23.76, 3.76, -15, 1.7, 2.2, 4], ['booth', -22.98, 6.1, -25, 1.7, 2.2, 4],
      ],
    },
    {
      id: 'high-booths', name: 'High-back booths', seating: 'booths', at: [-19.4, 3],
      pieces: [-4.6, -2.95, -1.3, 1.3, 2.95, 4.6].map((y): Piece => ['booth', -19.4, y, 90, 1.35, 2.4, 4]),
    },
    {
      id: 'corner-tables', name: 'Tables in the window corners', seating: 'tables', window: true, at: [-23.7, 13],
      pieces: [-15, -12.2, 12.2, 15].map((y): Piece => ['table', -23.7, y, 0, 1.85, 1, 4]),
    },
    {
      id: 'study-room-tables', name: 'Tables by the study rooms', seating: 'tables',
      pieces: [['table', -16.6, 9.7, 90, 1.85, 1, 4], ['table', -16.6, 12.3, 90, 1.85, 1, 4], ['table', -11.5, 11, 90, 1.85, 1, 4]],
    },
    {
      id: 'computers', name: 'Computer stations', seating: 'carrels',
      pieces: row(4, 1.25, 0, ['desk', -6.55, 10.65, 180, 1.2, 0.7, 1], ['desk', -6.55, 11.35, 0, 1.2, 0.7, 1]),
    },
  ],
  rooms: [
    { eid: 9341, ring: [[-5.2, 13.9], [-1.4, 13.9], [-1.4, 20.6], [-5.2, 20.6]] },
    { eid: 9342, ring: [[-7.9, 13.9], [-5.4, 13.9], [-5.4, 17.3], [-7.9, 17.3]] },
    { eid: 9343, ring: [[-9.5, 18.2], [-7.9, 18.2], [-7.9, 17.5], [-5.4, 17.5], [-5.4, 20.6], [-9.5, 20.6]], approx: true },
    { eid: 9344, ring: [[-12.5, 16.9], [-9.7, 16.9], [-9.7, 20.6], [-12.5, 20.6]], approx: true },
    { eid: 9345, ring: [[-13.2, 13.9], [-9.7, 13.9], [-9.7, 16.7], [-13.2, 16.7]], approx: true },
    { eid: 9346, ring: [[-15.7, 16.9], [-14.5, 16.9], [-14.5, 15.6], [-13.3, 15.6], [-13.3, 16.9], [-12.7, 16.9], [-12.7, 20.6], [-15.7, 20.6]], approx: true },
    { eid: 9347, ring: [[-17.8, 13.9], [-14.6, 13.9], [-14.6, 16.7], [-17.8, 16.7]], approx: true },
    { eid: 9348, ring: [[-17.9, -11.9], [-13.9, -11.9], [-13.9, -8.4], [-17.9, -8.4]] },
    { eid: 9349, ring: [[-13.7, -11.9], [-9.7, -11.9], [-9.7, -8.4], [-13.7, -8.4]] },
    { eid: 9350, ring: [[-9.6, -11.9], [-5.6, -11.9], [-5.6, -8.4], [-9.6, -8.4]] },
    { eid: 9351, ring: [[-5.4, -11.9], [-1.4, -11.9], [-1.4, -8.4], [-5.4, -8.4]] },
    { eid: 9352, ring: [[-1.2, -11.9], [2.8, -11.9], [2.8, -8.4], [-1.2, -8.4]] },
  ],
  marks: [{ at: [20.8, -0.1], label: 'Entrance' }, { at: [20.8, 9.3], label: 'To the Stacks' }],
  sources: [
    { name: "Western Libraries' space master plan, 2017 (page 28)", url: 'https://www.lib.uwo.ca/files/spacemasterplan/spacemasterplan.pdf' },
    { name: "Taylor's study space page, with photos", url: 'https://www.lib.uwo.ca/taylor/studyspace.html' },
    { name: "Taylor's rooms on the booking site", url: 'https://calendar.lib.uwo.ca/reserve/taylor' },
  ],
};
