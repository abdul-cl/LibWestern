import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan } from '@/lib/floors/types';

// Drawn from the architects' photos: no floor plan is published. The photos show how the commons, ramp, washrooms, study rooms and Lucy's lie next to each other.
// Guessed: which wing they are in (the doors and the corner beside them fit only the north side), all distances, the order inside Lucy's and the number of tables.
const GROUND: FloorPlan = {
  floor: 'Ground',
  basis: 'sketch',
  outline: [
    [-32, -37.5], [-13.7, -37.5], [-13.6, -33.9], [4, -33.9], [4, -24.7], [6.7, -24.7], [6.7, -22.1], [9.5, -22.1], [9.6, -12.4], [7.3, -12.4], [7.2, 10.6], [-25.5, 10.6], [-25.5, 4.5],
    [-32.4, 4.2],
  ],
  walls: [
    // The hallway's east wall with the way into Lucy's, then the ramp's wooden side and the glass rail of the commons.
    [-7.4, -33.7, -7.4, -23.6], [-7.4, -20.8, -7.4, -1.5], [-13.6, -33.9, -13.6, -29.4], [-12.8, -26.8, -12.8, -12.2, 0.3], [-14.8, -26.8, -14.8, -12.2, 0.12],
    [-14.8, -7.6, -12.8, -7.6, 0.3], [-28.2, -11, -28.2, -9.6, 0.12], [-28.2, -8.6, -28.2, -6.4, 0.12], [-28.2, -5.4, -28.2, -3.2, 0.12], [-28.2, -2.2, -28.2, -1.5, 0.12],
    [-31.9, -7.8, -28.2, -7.8, 0.12], [-31.9, -4.6, -28.2, -4.6, 0.12], [-32, -11, -28.2, -11],
    ...[-32.6, -26.4, -20.2, -14].map((y): [number, number, number, number, number] => [-27, y, -26.4, y, 0.6]),
  ],
  blocks: [
    { kind: 'cafe', ring: [[5.4, -21.9], [9.3, -21.9], [9.3, -18.9], [5.4, -18.9]], label: 'Kaiju Ramen' },
    { kind: 'cafe', ring: [[5.4, -18.7], [9.4, -18.7], [9.4, -15.7], [5.4, -15.7]], label: 'Bao Kitchen' },
    { kind: 'cafe', ring: [[5.4, -15.5], [9.4, -15.5], [9.4, -12.6], [5.4, -12.6]], label: 'Quesada' },
    { kind: 'cafe', ring: [[-5.6, -26.9], [1.4, -26.9], [1.4, -25], [-5.6, -25]], label: "Lucy's Grab & Go" },
    { kind: 'washrooms', ring: [[-23.8, -11], [-17.8, -11], [-17.8, -2.6], [-23.8, -2.6]], label: 'Washrooms' },
    { kind: 'stairs', ring: [[-14.8, -10.4], [-12.8, -10.4], [-12.8, -7.8], [-14.8, -7.8]], label: 'Steps' },
    { kind: 'solid', ring: [[-14.9, -12], [-12.7, -12], [-12.7, -10.6], [-14.9, -10.6]] },
    { kind: 'solid', ring: [[-7.2, -33.7], [3.8, -33.7], [3.8, -27.1], [-7.2, -27.1]] },
    { kind: 'solid', ring: [[-7.2, -12.2], [7.1, -12.2], [7, 10.4], [-25.3, 10.4], [-25.3, 4.3], [-32.2, 4], [-32.2, -1.3], [-7.2, -1.3]] },
  ],
  areas: [
    {
      id: 'long-tables', name: 'Long tables under the wooden ceiling', seating: 'tables', outlets: 'most', at: [-22.4, -26.4],
      pieces: row(5, 0, 2.9, ['table', -22.4, -30.8, 0, 3, 0.9, 8]),
    },
    { id: 'small-tables', name: 'Tables for four', seating: 'tables', outlets: 'most', at: [-18, -29.6], pieces: row(4, 0, 4.2, ['table', -18.1, -28, 0, 1, 1, 4]) },
    {
      id: 'north-tables', name: 'Tables at the north windows', seating: 'tables', outlets: 'most', window: true, at: [-20, -34.6],
      pieces: [['table', -23.6, -35.9, 0, 1.5, 0.8, 4], ['table', -15.8, -35.6, 0, 1.5, 0.8, 4]],
    },
    {
      id: 'lounge', name: 'Sofas and armchairs along the windows', seating: 'lounge', outlets: 'most', window: true, at: [-27.6, -20.9],
      pieces: [
        ['sofa', -29.8, -32.6, 180, 2.2, 0.9, 3],
        ...row(2, 0, 4.4, ['armchair', -30.5, -31.4, 0, 0.9, 0.85, 1], ['armchair', -29.1, -31.4, 0, 0.9, 0.85, 1], ['table', -29.8, -30, 0, 1.2, 0.6, 0], ['sofa', -29.8, -28.6, 180, 2.2, 0.9, 3]),
        ['armchair', -30.5, -22.6, 0, 0.9, 0.85, 1], ['armchair', -29.1, -22.6, 0, 0.9, 0.85, 1],
      ],
    },
    {
      id: 'rail-counter', name: 'Counter along the glass rail', seating: 'bar', outlets: 'most', at: [-15.6, -13],
      pieces: [['bar', -15.2, -22.8, 90, 5.6, 0.5, 5], ['bar', -15.2, -16.6, 90, 4.6, 0.5, 4]],
    },
    { id: 'purple-wall', name: 'Tables with a bench at the purple wall', seating: 'tables', outlets: 'most', at: [-16.6, -4], pieces: row(2, 0, 3.2, ['table', -16.6, -9.4, 90, 1.8, 0.8, 4]) },
    { id: 'hallway-counter', name: 'Counter across from the study rooms', seating: 'bar', outlets: 'most', at: [-25.2, -12], pieces: [['bar', -24.2, -6.8, 90, 5, 0.5, 5]] },
    {
      id: 'study-rooms', name: 'Three private study rooms', seating: 'tables', room: [[-31.9, -10.9], [-28.3, -10.9], [-28.3, -1.5], [-31.9, -1.5]], at: [-30, -7.8],
      pieces: row(3, 0, 3.2, ['table', -30.2, -9.4, 0, 1.6, 0.9, 4]),
    },
    { id: 'hall-benches', name: "Benches along Lucy's wall", seating: 'bench', at: [-9.6, -16.2], pieces: row(2, 0, 4.4, ['sofa', -7.9, -18.4, 90, 3.2, 0.7, 3]) },
  ],
  rooms: [],
  marks: [{ at: [-10.4, -33.7], label: 'Main entrance' }, { at: [-13.8, -20], label: 'Ramp' }],
  sources: [
    { name: 'Photos and description by Cornerstone Architecture', url: 'https://www.cornerstonearchitecture.ca/projects/education/' },
    { name: 'Somerville House renovation, Facilities Management', url: 'https://www.uwo.ca/fm/projects/capital_projects/somerville_renovation.html' },
    { name: 'Student blog on the lounge and its outlets, 2023', url: 'https://www.uwo.ca/se/thrive/blog/2023/my-top-5-study-spots-on-campus.html' },
    { name: 'Hospitality Services, places to eat', url: 'https://food.uwo.ca/' },
  ],
};

export const SOMERVILLE: BuildingPlans = { buildingId: 'somerville', frame: { x: 112.5, z: 18.6, turn: 9.9 }, floors: [GROUND] };
