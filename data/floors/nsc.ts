import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan, XY } from '@/lib/floors/types';

const HALL: XY[] = [[-9.5, 1.1], [13.2, 1.1], [13.2, 31.25], [10.4, 30], [7.6, 30], [7.2, 31.35], [-9.5, 31.45]];

// Only the outer walls and the hall's number of seats are known; this is the south end of the building.
// Where in the building the hall is, its shape, which way it faces and how its rows stand are guesses.
const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'sketch',
  outline: [[-22.7, 1.1], [25.9, 1.1], [26.45, 24.4], [24.6, 24.95], [24.7, 28.6], [19.6, 31.7], [14, 31.6], [10.4, 30], [7.6, 30], [7.2, 31.35], [-22.7, 31.5]],
  walls: [],
  blocks: [
    { kind: 'solid', ring: [[-22.7, 1.1], [-9.5, 1.1], [-9.5, 31.45], [-22.7, 31.5]] },
    { kind: 'solid', ring: [[13.2, 1.1], [25.9, 1.1], [26.45, 24.4], [24.6, 24.95], [24.7, 28.6], [19.6, 31.7], [14, 31.6], [13.2, 31.25]] },
  ],
  areas: [
    {
      id: 'hall', name: 'Lecture Hall 145', seating: 'lecture', room: HALL,
      pieces: row(23, 0, 0.95, ['bar', -5.05, 6.4, 0, 5.4, 0.4, 10], ['bar', 1.85, 6.4, 0, 5.4, 0.4, 10], ['bar', 8.75, 6.4, 0, 5.4, 0.4, 10]),
    },
  ],
  rooms: [],
  marks: [{ at: [1.85, 3.4], label: 'Front' }],
  sources: [
    { name: "Western's list of rooms for hire, 2026", url: 'https://www.ipb.uwo.ca/reservations/rental-costs.pdf' },
  ],
};

export const NSC: BuildingPlans = { buildingId: 'nsc', frame: { x: 193.4, z: -302.8, turn: -21.3 }, floors: [MAIN] };
