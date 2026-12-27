import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan } from '@/lib/floors/types';

// Drawn from King's own photos and the room sizes it publishes, which fit the building's outline in one way only. The Spriet Learning Commons lies a few steps lower.
// Guessed: that Cafe 54 is the room behind the booths, how far the theatre and the south wing reach, and exactly how many tables and chairs there are.
const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'sketch',
  outline: [
    [-15.7, 26.5], [-6.6, 26.5], [-6.6, 22.3], [22.8, 22.3], [22.9, 12.2], [12.2, 12.1], [12.1, -3.7], [21.4, -3.7], [21.3, -24.4], [-7.4, -24.3], [-7.4, -25.4], [-13.8, -25.4],
    [-13.6, -6.1], [-22.3, -6.1], [-22.2, 13.8], [-18.3, 13.8], [-18.3, 21.8], [-15.7, 21.8],
  ],
  walls: [
    // The glass rail above the Learning Commons, its ramp, and the row of columns.
    [-6.3, -4, -6.3, 6.2, 0.12], [-20.4, -4.3, -8.4, -4.3], [-4.3, -0.4, -3.7, -0.4, 0.6], [-4.3, 8.4, -3.7, 8.4, 0.6],
    // Cafe 54.
    [-5.9, 13, -4.2, 13, 0.12], [-2.4, 13, 3, 13, 0.12],
  ],
  blocks: [
    { kind: 'room', ring: [[-6.4, -24.1], [21.1, -24.2], [21.2, -3.9], [12, -3.9], [12, -6.5], [-6.4, -6.5]], label: 'Kenny Theatre' },
    { kind: 'solid', ring: [[-13.6, -25.2], [-9, -25.2], [-9, -6.3], [-13.4, -6.3]] },
    { kind: 'solid', ring: [[-5.4, -6.3], [0.6, -6.3], [0.6, -3.8], [-5.4, -3.8]], label: 'Shop' },
    { kind: 'stairs', ring: [[-3.4, -3.3], [5.4, -3.3], [5.4, -0.6], [-3.4, -0.6]], label: 'Stairs' },
    { kind: 'stairs', ring: [[-8.2, 6.6], [-6.3, 6.6], [-6.3, 9.6], [-8.2, 9.6]], label: 'Steps' },
    { kind: 'solid', ring: [[2.4, 8.8], [6, 8.8], [6, 11.6], [2.4, 11.6]], label: 'Fireplace' },
    { kind: 'cafe', ring: [[-5.9, 15.2], [3, 15.2], [3, 18], [-5.9, 18]], label: 'Cafe 54' },
    { kind: 'solid', ring: [[-22, 10.6], [-6.1, 10.6], [-6.1, 18.2], [3.2, 18.2], [3.2, 13], [22.6, 13], [22.6, 22.1], [-6.8, 22.1], [-6.8, 26.3], [-15.5, 26.3], [-15.5, 21.6], [-18.1, 21.6], [-18.1, 13.6], [-22, 13.6]] },
  ],
  areas: [
    {
      id: 'round-tables', name: 'Round tables in the Garron Lounge', seating: 'tables', at: [0.4, 3.4],
      pieces: [['round', 3.6, 2.2, 0, 1.2, 1.2, 4], ['round', 0.7, 1.4, 0, 1.2, 1.2, 4], ['round', -2.2, 1.9, 0, 1.2, 1.2, 4], ['round', 2.1, 5.3, 0, 1.2, 1.2, 4], ['round', -0.8, 5, 0, 1.2, 1.2, 4], ['round', -3.2, 5.4, 0, 1.2, 1.2, 4]],
    },
    {
      id: 'booths', name: 'Red booths by the fireplace', seating: 'booths', at: [-1.6, 11.8],
      pieces: [['booth', -3.6, 10.2, 90, 1.5, 2, 4], ['booth', -0.6, 10.2, 90, 1.5, 2, 4], ['booth', 8.6, 11, 90, 1.5, 1.9, 4]],
    },
    {
      id: 'armchairs', name: 'Armchairs in front of the fireplace', seating: 'lounge', at: [5.6, 6.6],
      pieces: [
        ['armchair', 3, 7.6, -50, 0.8, 0.8, 1], ['armchair', 5.4, 7.6, 50, 0.8, 0.8, 1], ['armchair', 6.6, 8.6, 70, 0.8, 0.8, 1], ['armchair', 1.6, 8.4, -70, 0.8, 0.8, 1],
        ['round', 7.2, 3, 0, 0.8, 0.8, 0], ['armchair', 5.9, 3, -90, 0.8, 0.8, 1], ['armchair', 8.5, 3, 90, 0.8, 0.8, 1], ['armchair', 7.2, 1.7, 0, 0.8, 0.8, 1], ['armchair', 7.2, 4.3, 180, 0.8, 0.8, 1],
      ],
    },
    {
      id: 'window-sofas', name: 'Sofas along the glass wall', seating: 'lounge', window: true, at: [10.2, -2.8],
      pieces: row(2, 0, 4.2, ['sofa', 10.9, -1.2, 0, 1.7, 0.85, 2], ['table', 10.9, 0.3, 0, 1.2, 0.6, 0], ['sofa', 10.9, 1.8, 180, 1.7, 0.85, 2]),
    },
    { id: 'rail-seats', name: 'Seats along the glass rail', seating: 'bench', at: [-4.8, -1.8], pieces: row(4, 0, 2.2, ['sofa', -5.7, -2.6, -90, 1.8, 0.8, 2]) },
    { id: 'commons-tables', name: 'Tables in the Spriet Learning Commons', seating: 'tables', at: [-15, 1.6], pieces: row(3, 3.6, 0, ...row(3, 0, 2.8, ['table', -18.4, -2.4, 0, 1.6, 0.75, 4])) },
    { id: 'commons-counter', name: 'Counter along the west windows', seating: 'bar', window: true, at: [-18.2, 5.9], pieces: [['bar', -21.7, 1.6, -90, 6, 0.5, 6]] },
    {
      id: 'commons-couches', name: 'Green and grey couches', seating: 'lounge', at: [-14.4, 9.8],
      pieces: row(2, 4, 0, ['sofa', -16.6, 7.6, 180, 1.8, 0.8, 2], ['sofa', -16.6, 8.4, 0, 1.8, 0.8, 2]),
    },
    { id: 'cushioned-steps', name: 'Cushioned steps to sit on', seating: 'bench', at: [-8.4, -3.4], pieces: row(2, 0, 4.6, ['sofa', -6.9, -0.6, 90, 4.2, 0.9, 4]) },
  ],
  rooms: [],
  marks: [{ at: [11.9, 9.4], label: 'Entrance' }, { at: [-14.4, -5.2], label: 'Ramp' }],
  sources: [
    { name: "Photos of the lounges on King's page about its campus spaces", url: 'https://kings.uwo.ca/our-campus/campus-spaces/' },
    { name: "Sizes of the lounges and the theatre, King's event venues", url: 'https://kings.uwo.ca/community/facility-rentals/' },
  ],
};

export const KINGS_SLC: BuildingPlans = { buildingId: 'kings-slc', frame: { x: 1577.3, z: -373.2, turn: -20.9 }, floors: [MAIN] };
