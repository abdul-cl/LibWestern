import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan } from '@/lib/floors/types';

// Drawn from photos and the building's outline: no floor plan is published. The Grand Hall, the lobby and its stairs are about where they should be.
// Guessed: where the walls between them run, how many tables there are and where each one stands.
const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'sketch',
  outline: [
    [20.3, -57.2], [20.3, -1.1], [21.6, 35.6], [0.9, 35.6], [-2, 40.5], [-44.1, 14.1], [-34.4, -3.5], [-17.5, 5.2], [-12, 5.8], [-7.6, 4.4], [-3.4, 0.9], [-0.6, -3.8], [0.8, -9],
    [1.4, -15], [1.5, -58.2],
  ],
  walls: [[-12, 6, -12.9, 7.4], [-14.6, 10.2, -24.5, 26.2]],
  blocks: [
    { kind: 'solid', ring: [[6.6, -56.8], [20.1, -56.9], [20.1, -1], [21.3, 35.3], [12.3, 35.3], [10.5, 28], [10.5, -28], [6.6, -28]], label: 'Maker space' },
    { kind: 'solid', ring: [[-14.6, 10.5], [-9.3, 13.8], [4.5, 35.3], [1.1, 35.3], [-2.1, 40.1], [-24.4, 26.1]] },
    { kind: 'stairs', ring: [[3.6, 21.6], [6.2, 21.6], [6.2, 17.4], [5.3, 14.3], [3, 12.2], [0, 11.7], [-0.8, 13.6], [1.8, 14.2], [3.2, 15.7], [3.7, 17.8]], label: 'Spiral stairs' },
  ],
  areas: [
    {
      id: 'grand-hall', name: 'Grand Hall', seating: 'tables', window: true, note: 'Closed to study when there is an event or an exam.',
      room: [[-34.2, -3.2], [-17.4, 5.5], [-12.1, 6.1], [-24.6, 26], [-43.8, 14]],
      pieces: row(4, 4.68, 2.7, ...row(4, -2.15, 3.72, ['table', -33.08, 1.11, 30, 1.8, 0.75, 6])),
    },
    {
      id: 'window-tables', name: 'Wooden tables along the courtyard windows', seating: 'tables', window: true, note: 'Founders Café is on this floor.',
      pieces: [
        ['table', -3.3, 5.3, -40, 1.5, 0.8, 4], ['table', 0.9, 0.3, -59, 1.5, 0.8, 4], ['table', 3.3, -4.4, -75, 1.5, 0.8, 4], ['table', 4.6, -8.8, -85, 1.5, 0.8, 4],
        ...row(3, 0, -4.6, ['table', 4.9, -13.6, -90, 1.5, 0.8, 4]),
      ],
    },
    {
      id: 'round-tables', name: 'Small round tables at the glass', seating: 'lounge', window: true,
      pieces: [['round', -9.4, 6.4, 72, 0.7, 0.7, 2], ['round', 0.6, -3.3, 23, 0.7, 0.7, 2], ['round', 2.8, -11.3, 0, 0.7, 0.7, 2], ['round', 2.9, -20.5, 0, 0.7, 0.7, 2]],
    },
    {
      id: 'benches', name: 'Leather benches in the lobby', seating: 'lounge',
      pieces: [['sofa', 7.2, -5.6, -90, 2.6, 0.8, 3], ['sofa', 8.4, -7.6, 0, 1.6, 0.8, 1], ['sofa', -6.34, 16.7, -123, 2.6, 0.8, 3], ['sofa', -6.8, 14.97, -33, 1.5, 0.8, 1]],
    },
    {
      id: 'stairs', name: 'Round bench and chairs by the spiral stairs', seating: 'lounge',
      pieces: [['sofa', 0.3, 9.6, 150, 2.6, 0.8, 2], ['sofa', 3.06, 9, 186, 2.6, 0.8, 2], ...row(3, 1.7, 3.1, ['round', -2.2, 15.5, 60, 0.7, 0.7, 2])],
    },
  ],
  rooms: [],
  marks: [{ at: [3.6, -57], label: 'North entrance' }, { at: [8.4, 35], label: 'Forecourt entrance' }, { at: [-22.6, 2.9], label: 'Courtyard doors' }],
  sources: [
    { name: 'Photos and sketch by the architects, Perkins&Will', url: 'https://perkinswill.com/project/western-university-ronald-d-schmeichel-building-for-entrepreneurship-and-innovation/' },
    { name: 'Photo of the Grand Hall by Conference Services', url: 'https://cateringandconferences.uwo.ca/venues' },
    { name: "Ivey students' study spots, 2026", url: 'https://www.ivey.uwo.ca/hba/blog/2026/03/where-western-works-the-best-study-spots-on-campus/' },
  ],
};

export const SEI: BuildingPlans = { buildingId: 'sei', frame: { x: -66, z: 58.6, turn: -34 }, floors: [MAIN] };
