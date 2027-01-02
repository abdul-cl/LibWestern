import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan } from '@/lib/floors/types';

// Drawn from photos and the building's outline: no floor plan is published. The rooms lie next to each other as in the photos, and the Collaboration Space has
// the 16 tables and 60 chairs its rules name. Guessed: how long each room is, where the maker space ends, and the number of tables outside that room.
const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'sketch',
  outline: [
    [20.3, -57.2], [20.3, -1.1], [21.6, 35.6], [0.9, 35.6], [-2, 40.5], [-44.1, 14.1], [-34.4, -3.5], [-17.5, 5.2], [-12, 5.8], [-7.6, 4.4], [-3.4, 0.9], [-0.6, -3.8], [0.8, -9],
    [1.4, -15], [1.5, -58.2],
  ],
  walls: [
    [-12, 6, -12.9, 7.4], [-14.6, 10.2, -24.5, 26.2],
    // The glass wall that closes the Collaboration Space off, the glass doors to the classroom hallway, and the columns.
    [5.4, -57.6, 5.4, -46, 0.12], [1.5, -24.4, 2.5, -24.4, 0.12], [4.5, -24.4, 5.6, -24.4, 0.12],
    ...[-50, -43.2, -36.4, -29.6].map((y): [number, number, number, number, number] => [5.1, y, 5.7, y, 0.6]),
  ],
  blocks: [
    { kind: 'cafe', ring: [[8, -24.8], [20.1, -24.8], [20.1, -20.4], [5.6, -20.4], [5.6, -24.4], [8, -24.4]], label: 'Founders Cafe' },
    { kind: 'room', ring: [[5.6, -20.2], [20.1, -20.2], [20.1, -3], [5.6, -3]], label: 'Classrooms' },
    { kind: 'solid', ring: [[10.5, -2.8], [20.1, -2.8], [20.1, -1], [21.3, 35.3], [12.3, 35.3], [10.5, 28]], label: 'Maker space' },
    // The low wooden wall behind the couches.
    { kind: 'solid', ring: [[9, -43.4], [17, -43.4], [17, -42.9], [9, -42.9]] },
    { kind: 'solid', ring: [[-14.6, 10.5], [-9.3, 13.8], [4.5, 35.3], [1.1, 35.3], [-2.1, 40.1], [-24.4, 26.1]] },
    { kind: 'stairs', ring: [[3.6, 21.6], [6.2, 21.6], [6.2, 17.4], [5.3, 14.3], [3, 12.2], [0, 11.7], [-0.8, 13.6], [1.8, 14.2], [3.2, 15.7], [3.7, 17.8]], label: 'Spiral stairs' },
  ],
  areas: [
    {
      id: 'grand-hall', name: 'Grand Hall', spot: 'sei-grand-hall', seating: 'tables', window: true, note: 'Closed to study when there is an event or an exam.',
      room: [[-34.2, -3.2], [-17.4, 5.5], [-12.1, 6.1], [-24.6, 26], [-43.8, 14]],
      pieces: row(4, 4.68, 2.7, ...row(4, -2.15, 3.72, ['table', -33.08, 1.11, 30, 1.8, 0.75, 6])),
    },
    {
      id: 'collaboration-space', name: 'Collaboration Space', seating: 'tables', window: true, note: 'Closed off when it is booked for an event.', at: [12.9, -52.6],
      pieces: row(4, 3.6, 0, ...row(3, 0, 3, ['table', 7.5, -55.4, 0, 1.7, 0.75, 4]), ['table', 7.5, -46.4, 0, 1.7, 0.75, 3]),
    },
    {
      id: 'wooden-tables', name: 'Wooden tables by Founders Cafe', seating: 'tables', at: [12.9, -29.6],
      pieces: [...row(4, 0, 3.4, ['table', 7.2, -40.4, 90, 1.5, 0.8, 4]), ...row(5, 0, 3.2, ['table', 18.2, -40.4, 90, 1.5, 0.8, 4]), ...row(3, 2.7, 0, ['table', 10, -27.6, 90, 1.5, 0.8, 4])],
    },
    {
      id: 'orange-couches', name: 'Orange couches in the Collision Space', seating: 'lounge', at: [12.9, -36.4],
      pieces: row(2, 0, 5.4, ['sofa', 13.2, -42.3, 0, 3.4, 0.8, 4], ['sofa', 11.1, -40.9, -90, 1.8, 0.8, 2], ['round', 13.6, -40.2, 0, 1.1, 1.1, 0]),
    },
    {
      id: 'window-chairs', name: 'Armchairs along the courtyard windows', seating: 'lounge', window: true, at: [3.4, -7.4],
      pieces: [
        ...row(4, 0, 3.5, ['round', 2.5, -40, 0, 0.75, 0.75, 2]), ...row(4, 0, 3.6, ['round', 2.4, -21.6, 0, 0.75, 0.75, 2]),
        ['round', -1.9, 3.7, 50, 0.75, 0.75, 2], ['round', -9.4, 6.4, 72, 0.7, 0.7, 2],
      ],
    },
    {
      id: 'window-benches', name: 'Benches at the courtyard windows', seating: 'bench', window: true, at: [3.4, -49],
      pieces: row(3, 0, 3.4, ['sofa', 2, -55, -90, 2.4, 0.5, 3]),
    },
    {
      id: 'high-tables', name: 'High tables by the courtyard windows', seating: 'bar', window: true, at: [-1, 1.4],
      pieces: [['bar', -4.65, 6.55, -40, 2.2, 0.4, 3], ['bar', -4.91, 6.25, 140, 2.2, 0.4, 3], ['bar', 1.28, 0.5, -60, 2.2, 0.4, 3], ['bar', 0.94, 0.3, 120, 2.2, 0.4, 3]],
    },
    { id: 'long-table', name: 'Long wooden table by the Grand Hall doors', seating: 'tables', at: [-8.6, 13.4], pieces: [['table', -9.4, 11.1, 32, 2.4, 0.9, 6]] },
    {
      id: 'benches', name: 'Orange couches in the lobby', seating: 'lounge', at: [-5.5, 18.4],
      pieces: [['sofa', 7.4, 4.4, -90, 2.6, 0.8, 3], ['sofa', 8.6, 2.4, 0, 1.6, 0.8, 1], ['sofa', -5.7, 17.7, -123, 2.6, 0.8, 3], ['sofa', -6.2, 15.95, -33, 1.5, 0.8, 1]],
    },
    {
      id: 'stairs', name: 'Round bench and chairs by the spiral stairs', seating: 'lounge', at: [0.2, 9.2],
      pieces: [['sofa', 0.3, 9.6, 150, 2.6, 0.8, 2], ['sofa', 3.06, 9, 186, 2.6, 0.8, 2], ...row(3, 1.7, 3.1, ['round', -2.2, 15.5, 60, 0.7, 0.7, 2])],
    },
  ],
  rooms: [],
  marks: [{ at: [3.3, -57.4], label: 'North entrance' }, { at: [8.4, 35], label: 'Forecourt entrance' }, { at: [-22.6, 2.9], label: 'Courtyard doors' }],
  sources: [
    { name: 'Photos and sketch by the architects, Perkins&Will', url: 'https://perkinswill.com/project/western-university-ronald-d-schmeichel-building-for-entrepreneurship-and-innovation/' },
    { name: 'Photos by Cornerstone Architecture', url: 'https://www.cornerstonearchitecture.ca/projects/education/' },
    { name: "Photos of each space on Morrissette Entrepreneurship's site", url: 'https://entrepreneurship.uwo.ca/about-us/our-new-building/' },
    { name: "The building's Space Use Policy, 2025", url: 'https://entrepreneurship.uwo.ca/media/z2jdfxao/seib-space-use-policy-final-24-sep-2025.pdf' },
    { name: 'Photo of the Grand Hall by Conference Services', url: 'https://cateringandconferences.uwo.ca/venues' },
    { name: "Ivey students' study spots, 2026", url: 'https://www.ivey.uwo.ca/hba/blog/2026/03/where-western-works-the-best-study-spots-on-campus/' },
  ],
};

export const SEI: BuildingPlans = { buildingId: 'sei', frame: { x: -66, z: 58.6, turn: -34 }, floors: [MAIN] };
