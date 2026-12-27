import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan, XY } from '@/lib/floors/types';

const HALL: XY[] = [[-28.2, -17.9], [-1, -17.9], [-1, 2.8], [-3.7, 1.85], [-28.2, 0.7]];

// Only the outer walls, the hall's number of seats and its size are known; this is the middle of the building's straight wing.
// Where in the building the hall is, which way it faces and how its rows stand are guesses.
const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'sketch',
  outline: [[-32, -17.9], [2.7, -17.9], [2.7, 4.1], [-3.7, 1.85], [-32, 0.55]],
  walls: [],
  blocks: [
    { kind: 'solid', ring: [[-32, -17.9], [-28.2, -17.9], [-28.2, 0.7], [-32, 0.55]] },
    { kind: 'solid', ring: [[-1, -17.9], [2.7, -17.9], [2.7, 4.1], [-1, 2.8]] },
  ],
  areas: [
    {
      id: 'hall', name: 'Lecture Hall 110', seating: 'lecture', room: HALL,
      pieces: [
        ...row(13, 0, 0.95, ['bar', -14.6, -13.5, 0, 8.1, 0.4, 15]),
        ...row(10, -0.29, 0.9, ['bar', -22.5, -12.3, 18, 5.4, 0.4, 10]), ...row(10, 0.29, 0.9, ['bar', -6.7, -12.3, -18, 5.4, 0.4, 10]),
      ],
    },
  ],
  rooms: [],
  marks: [{ at: [-14.6, -15.9], label: 'Front' }],
  sources: [
    { name: "Tourism London on Western's halls", url: 'https://londontourism.ca/western-university' },
    { name: 'List of large classrooms in the Senate minutes, 2009', url: 'https://www.uwo.ca/univsec/senate/minutes/2009/r0906scup_app1.pdf' },
  ],
};

export const MIDDLESEX: BuildingPlans = { buildingId: 'middlesex', frame: { x: 424.8, z: -177.6, turn: 34.6 }, floors: [MAIN] };
