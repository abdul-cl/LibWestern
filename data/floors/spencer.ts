import type { BuildingPlans, FloorPlan, Piece } from '@/lib/floors/types';

// The hall with the cafe's counters on both sides, the pillar and the seats at the far end by the windows are from the photo, the 98 seats from the newsletter.
// Guessed: where in the building it is (drawn on its west side, among the trees), how many of each kind of seat there are and where they stand.
const LOWER: FloorPlan = {
  floor: 'Lower level',
  basis: 'sketch',
  outline: [
    [-23.2, -2.8], [-11.2, -2.6], [-11.2, -8.8], [-5.9, -8.7], [-5.9, -13], [9.9, -13], [10.1, 9.8], [10.1, 27.1], [-19.8, 27.1], [-19.8, 18], [-29.7, 18], [-29.6, 10.6],
  ],
  walls: [
    // The pillar in the hall, the rail and the low wall by the booths.
    [-11.9, 7, -11.4, 7, 0.6], [-17.2, 4.2, -17.2, 8.6, 0.1], [-28.2, 15.4, -19.6, 15.4, 0.15],
  ],
  blocks: [
    { kind: 'cafe', ring: [[-15.4, -2.5], [-7.4, -2.5], [-7.4, 3], [-15.4, 3]], label: "DaVinci's Cafe" },
    { kind: 'cafe', ring: [[-14.4, 11.2], [-9.6, 11.2], [-9.6, 13], [-14.4, 13]], label: 'Counter' },
    { kind: 'stairs', ring: [[-7, 4], [-4.6, 4], [-4.6, 11], [-7, 11]], label: 'Steps' },
    { kind: 'solid', ring: [[-14.4, 13.2], [-4.6, 13.2], [-4.6, 27], [-19.6, 27], [-19.6, 18.2], [-14.4, 18.2]] },
    { kind: 'solid', ring: [[-11, -8.6], [-5.7, -8.6], [-5.7, -12.8], [-4.6, -12.8], [-4.6, 2.8], [-7.2, 2.8], [-7.2, -2.7], [-11, -2.7]] },
    { kind: 'solid', ring: [[-1, -12.8], [9.7, -12.8], [9.9, 27], [-1, 27]] },
  ],
  areas: [
    {
      id: 'window-tables', name: 'Tables by the tall windows', seating: 'tables', window: true, at: [-22.4, 4.1],
      pieces: [[-22.2, 0], [-19.4, 0], [-23.6, 2.7], [-20.8, 2.7], [-25, 5.4], [-22.2, 5.4], [-19.4, 5.4], [-26.3, 8.1], [-23.5, 8.1], [-20.7, 8.1], [-27.6, 10.8], [-24.8, 10.8], [-22, 10.8]]
        .map(([x, y]): Piece => ['table', x, y, 0, 1.3, 0.8, 4]),
    },
    { id: 'booths', name: 'Booths', seating: 'booths', at: [-23.6, 17], pieces: [-26.8, -24.7, -22.6, -20.5].map((x): Piece => ['booth', x, 16.8, 90, 1.5, 1.9, 4]) },
    { id: 'large-tables', name: 'Large tables for groups', seating: 'tables', at: [-24.6, 12.4], pieces: [['table', -26.6, 13.5, 0, 2.6, 1, 8], ['table', -22.6, 13.5, 0, 2.6, 1, 8]] },
    { id: 'rail-stools', name: 'Stools at the rail', seating: 'bar', at: [-14.6, 6.4], pieces: [['bar', -16.8, 6.4, -90, 3, 0.45, 4]] },
    {
      id: 'lounge', name: 'Lounge chairs', seating: 'lounge', at: [-16.9, 15.8],
      pieces: [
        ['sofa', -16.9, 14.4, 0, 2.2, 0.8, 3], ['sofa', -16.9, 17.3, 180, 2.2, 0.8, 3],
        ['armchair', -18.7, 15.3, -90, 0.8, 0.8, 1], ['armchair', -18.7, 16.4, -90, 0.8, 0.8, 1], ['armchair', -15.1, 15.3, 90, 0.8, 0.8, 1], ['armchair', -15.1, 16.4, 90, 0.8, 0.8, 1],
      ],
    },
  ],
  rooms: [],
  sources: [
    { name: "Photo of DaVinci's Cafe on Hospitality Services' site, 2026", url: 'https://food.uwo.ca/davincis-cafe' },
    { name: "Western Engineering's newsletter on the same room, 2005", url: 'https://www.eng.uwo.ca/news/newsletter/nov05/daVinci.htm' },
  ],
};

// Only the outer walls and the room's number are known; this is the front of the building. The guide calls it a little room.
// Where on the floor it is, its size, what stands in it and the hallways are guesses.
const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'sketch',
  outline: [
    [-18.6, -48.4], [-9.8, -48.3], [-9.8, -47.1], [12.4, -46.9], [12.4, -49.1], [27.6, -49.2], [27.7, -39], [31.3, -39], [31.3, -27.2], [16.1, -27], [16, -29.7], [9.9, -29.8], [10, -13], [-5.9, -13], [-6.1, -30.1],
    [-18.6, -30.2],
  ],
  walls: [],
  blocks: [
    { kind: 'solid', ring: [[-18.4, -48.2], [-10, -48.1], [-10, -46.9], [12.6, -46.7], [12.6, -48.9], [27.4, -49], [27.4, -40.6], [-18.4, -40.6]] },
    { kind: 'solid', ring: [[-18.4, -37.2], [0.2, -37.2], [0.2, -13.2], [-5.7, -13.2], [-5.9, -30.3], [-18.4, -30.4]] },
    { kind: 'solid', ring: [[10.2, -37.2], [31.1, -37.2], [31.1, -27.4], [16.3, -27.2], [16.2, -29.9], [10.2, -30]] },
    { kind: 'solid', ring: [[3.6, -30], [9.7, -30], [9.8, -13.2], [3.6, -13.2]] },
  ],
  areas: [
    {
      id: 'ues-lounge', name: 'UES Lounge, room 1001', seating: 'lounge', spot: 'ues-lounge', note: "The engineering students' society runs it", room: [[3.6, -37.2], [10, -37.2], [10, -30.2], [3.6, -30.2]],
      pieces: [
        ['sofa', 6.8, -30.8, 180, 2.4, 0.85, 3], ['sofa', 9.4, -33.2, 90, 2.4, 0.85, 3], ['sofa', 4.2, -33.2, -90, 2.4, 0.85, 3], ['armchair', 5.8, -32.6, 0, 0.8, 0.8, 1], ['armchair', 6.8, -32.6, 0, 0.8, 0.8, 1],
        ['armchair', 7.8, -32.6, 0, 0.8, 0.8, 1], ['table', 6.8, -35.5, 0, 2.6, 1, 8],
      ],
    },
  ],
  rooms: [],
  sources: [
    { name: "Western Engineering's First Year Guide 2026/27, pages 7 and 14", url: 'https://www.eng.uwo.ca/undergraduate/First-Year-Guide-book-26_eng.pdf' },
  ],
};

export const SPENCER: BuildingPlans = { buildingId: 'spencer', frame: { x: -39.4, z: 288.4, turn: -4.1 }, floors: [LOWER, MAIN] };
