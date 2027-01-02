import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan } from '@/lib/floors/types';

// The student lounge of the Academic Pavilion, drawn from two photos: the furniture and how it stands are as in them. Only the lounge is drawn.
// Guessed: its size, the kitchenette's place, the doors and where in the pavilion it is. No plan is published. The architects say that the
// study lounges are in corners of this floor, and the lounge's windows look out on the woods, which are to the west.
const SECOND: FloorPlan = {
  floor: '2nd',
  basis: 'sketch',
  outline: [[31.2, -16.28], [45.1, -15.6], [45.18, -1.6], [31.2, -1.6]],
  walls: [[31.4, -4.6, 34.2, -4.6], [36.4, -4.6, 45, -4.6]],
  blocks: [{ kind: 'solid', ring: [[38.6, -5.6], [42.6, -5.6], [42.6, -4.8], [38.6, -4.8]], label: 'Kitchenette' }],
  areas: [
    { id: 'tables', name: 'Tables for four', seating: 'tables', at: [35.6, -7.4], pieces: [['table', 34.4, -8.9, 0, 1.3, 0.9, 4], ['table', 37.5, -10.7, 0, 1.3, 0.9, 4], ['table', 39.7, -8.1, 0, 1.3, 0.9, 4]] },
    { id: 'high-tables', name: 'High tables with stools', seating: 'bar', at: [43, -9.9], pieces: row(2, 0, 3.4, ['table', 43.7, -11.6, 0, 2, 0.8, 4]) },
    {
      id: 'armchairs', name: 'Armchairs at the big windows', seating: 'lounge', window: true, at: [38.1, -12.5],
      pieces: [
        ['table', 38.1, -14.1, 0, 0.7, 0.7, 0], ['armchair', 37.1, -14.7, -60, 0.75, 0.75, 1], ['armchair', 39.1, -14.7, 60, 0.75, 0.75, 1], ['armchair', 37.1, -13.4, -120, 0.75, 0.75, 1],
        ['armchair', 39.1, -13.4, 120, 0.75, 0.75, 1],
      ],
    },
    { id: 'booths', name: 'Yellow booths by the windows', seating: 'booths', window: true, at: [33, -12.4], pieces: [['booth', 32.9, -14, 90, 1.1, 1.8, 2], ['booth', 43.3, -14.2, 90, 1.1, 1.8, 2]] },
  ],
  rooms: [],
  marks: [{ at: [38, -3], label: 'Hallway' }],
  sources: [
    { name: 'Photos of the student spaces, School of Food and Nutritional Sciences', url: 'https://www.uwo.ca/fhs/fns/teaching-facilities/student-spaces.html' },
    { name: "The Academic Pavilion on its architects' site", url: 'https://www.hdrinc.com/portfolio/brescia-university-college-academic-pavilion' },
  ],
};

export const BRESCIA: BuildingPlans = { buildingId: 'brescia', frame: { x: -507.4, z: 599.7, turn: -111.2 }, floors: [SECOND] };
