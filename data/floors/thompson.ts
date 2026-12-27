import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan } from '@/lib/floors/types';

// Only the outer walls are known. A student writes of halls full of people studying, with windows along almost every wall.
// Where the halls run, how wide they are and how many tables stand in them are guesses.
const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'sketch',
  outline: [
    [-10, -47.3], [-4, -47.3], [-4, -51.2], [5.8, -51.2], [5.8, -47.1], [12.3, -47.1], [12.3, 49.1], [2.5, 49.2], [2.5, 52.1], [-6.9, 52.2], [-6.9, 48.2], [-10, 48.3], [-10, 15.3], [-14.5, 15.3], [-14.5, -28.2],
    [-10, -28.1],
  ],
  walls: [],
  blocks: [
    { kind: 'solid', ring: [[-9.8, -47.1], [-3.8, -47.1], [-3.8, -51], [5.6, -51], [5.6, -46.9], [7.8, -46.9], [7.8, -9], [-9.8, -9]] },
    { kind: 'solid', ring: [[-9.8, -5.2], [7.8, -5.2], [7.8, 48.9], [2.3, 49], [2.3, 51.9], [-6.7, 52], [-6.7, 48], [-9.8, 48.1]] },
  ],
  areas: [
    { id: 'east-hall', name: 'Tables along the east hall', seating: 'tables', window: true, at: [9.6, 1.6], pieces: row(15, 0, 6.2, ['table', 11.1, -42, 90, 1.5, 0.8, 4]) },
    { id: 'west-hall', name: 'Tables along the west hall', seating: 'tables', window: true, at: [-11.8, -6.4], pieces: row(10, 0, 4.4, ['table', -13.3, -26.2, 90, 1.5, 0.8, 4]) },
  ],
  rooms: [],
  sources: [
    { name: "Ivey students' guide to study spots, 2023", url: 'https://www.ivey.uwo.ca/hba/blog/2023/11/saving-weldon-western-s-lesser-known-study-spots/' },
  ],
};

export const THOMPSON: BuildingPlans = { buildingId: 'thompson', frame: { x: 15, z: 395.1, turn: -3.9 }, floors: [MAIN] };
