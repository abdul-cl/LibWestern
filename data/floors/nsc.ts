import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan, XY } from '@/lib/floors/types';

const HALL: XY[] = [[-9.5, 1.1], [13.2, 1.1], [13.2, 31.25], [10.4, 30], [7.6, 30], [7.2, 31.35], [-9.5, 31.45]];

// Known: the outer walls, the hall's number of seats, and from OpenStreetMap where the Nucleus, Einstein's and the doors are. Guessed: that they are
// all on one floor, the inside walls, where each counter is, how the tables stand, and the hall's place, shape and rows.
const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'sketch',
  outline: [
    [-19.5, -37.7], [10.6, -37.6], [10.8, -14.8], [23.6, -14.5], [24.1, -6.2], [29.1, -5.8], [28.8, 1], [25.9, 1.1], [26.45, 24.4], [24.6, 24.95], [24.7, 28.6], [19.6, 31.7], [14, 31.6],
    [10.4, 30], [7.6, 30], [7.2, 31.35], [-22.7, 31.5], [-22.7, -18.1], [-19.8, -18],
  ],
  walls: [
    // The food hall, open to the hallway in the middle.
    [-19.6, -26.3, -4.4, -26.3], [-4.4, -26.3, -4.4, -18.2], [-4.4, -14.9, -4.4, -6.3],
    // Lecture Hall 145, with its doors at the end of the hallway.
    [-9.5, 1.1, -3.2, 1.1], [-0.6, 1.1, 13.2, 1.1], [-9.5, 1.1, -9.5, 31.4], [13.2, 1.1, 13.2, 31.2],
  ],
  blocks: [
    { kind: 'solid', ring: [[-19.4, -37.5], [-7.2, -37.5], [-7.2, -26.45], [-19.4, -26.45]] },
    { kind: 'solid', ring: [[-4.25, -26.3], [-1, -26.3], [-1, -18.2], [-4.25, -18.2]] },
    { kind: 'solid', ring: [[4, -24], [10.6, -24], [10.7, -18.2], [4, -18.2]] },
    { kind: 'solid', ring: [[1, -14.9], [10.7, -14.7], [23.5, -14.4], [24, -6.1], [29, -5.7], [28.7, 0.9], [1, 0.9]] },
    { kind: 'solid', ring: [[-22.6, -6.2], [-4.5, -6.2], [-4.5, 0.9], [-9.6, 0.9], [-9.6, 31.35], [-22.6, 31.4]] },
    { kind: 'solid', ring: [[13.3, 1.2], [25.8, 1.2], [26.35, 24.3], [24.5, 24.9], [24.6, 28.5], [19.6, 31.6], [14, 31.5], [13.3, 31.2]] },
    { kind: 'cafe', ring: [[-19.4, -26.2], [-12.4, -26.2], [-12.4, -23.6], [-19.4, -23.6]], label: 'Pizza Pizza' },
    { kind: 'cafe', ring: [[-11.6, -26.2], [-4.6, -26.2], [-4.6, -23.6], [-11.6, -23.6]], label: 'Grab & Go' },
    { kind: 'cafe', ring: [[-22.5, -9], [-14.2, -9], [-14.2, -6.4], [-22.5, -6.4]], label: 'Tim Hortons' },
    { kind: 'cafe', ring: [[-13.2, -9], [-4.6, -9], [-4.6, -6.4], [-13.2, -6.4]], label: 'Casa Burrito' },
    { kind: 'cafe', ring: [[5, -30.8], [10.5, -30.8], [10.5, -24.2], [5, -24.2]], label: "Einstein's" },
  ],
  areas: [
    {
      id: 'food-hall', name: 'Nucleus food hall', seating: 'tables', spot: 'nsc-tables', at: [-12.9, -16.8], note: 'How many tables there are is our guess',
      pieces: [...row(4, 3.4, 0, ['table', -18, -21.4, 0, 1.2, 0.8, 4], ['table', -18, -19.2, 0, 1.2, 0.8, 4], ['table', -18, -12, 0, 1.2, 0.8, 4]), ...row(3, 3.4, 0, ['table', -14.6, -14.2, 0, 1.2, 0.8, 4])],
    },
    {
      id: 'einsteins', name: "Tables by Einstein's", seating: 'tables', spot: 'nsc-tables', at: [-2.4, -30.1],
      pieces: [...row(3, 0, 3, ['table', -5.3, -34.6, 0, 1.2, 0.8, 4], ['table', -2.1, -34.6, 0, 1.2, 0.8, 4]), ...row(2, 2.7, 0, ['table', 6.3, -35.6, 0, 1.2, 0.8, 4], ['table', 6.3, -33.1, 0, 1.2, 0.8, 4])],
    },
    {
      id: 'hall', name: 'Lecture Hall 145', seating: 'lecture', spot: 'nsc-lecture-halls', room: HALL,
      pieces: row(23, 0, 0.95, ['bar', -5.05, 6.4, 0, 5.4, 0.4, 10], ['bar', 1.85, 6.4, 0, 5.4, 0.4, 10], ['bar', 8.75, 6.4, 0, 5.4, 0.4, 10]),
    },
  ],
  rooms: [],
  marks: [
    { at: [2, -36.6], label: 'To Taylor Library' }, { at: [-21.2, -16.8], label: 'West doors' }, { at: [9.4, -16.4], label: 'East doors' }, { at: [-1.8, -3.9], label: 'Vending machines' },
    { at: [1.85, 3.4], label: 'Front' },
  ],
  sources: [
    { name: "Western's list of rooms for hire, 2026", url: 'https://www.ipb.uwo.ca/reservations/rental-costs.pdf' },
    { name: 'Hospitality Services on where to eat, with photos of the counters', url: 'https://food.uwo.ca/find-food' },
    { name: 'Thrive on the food hall, 2024', url: 'https://www.uwo.ca/se/thrive/blog/2024/my-favourite-campus-eats.html' },
    { name: 'Thrive on the food outside Taylor Library, 2023', url: 'https://www.uwo.ca/se/thrive/blog/2023/my-top-5-study-spots-on-campus.html' },
    { name: 'OpenStreetMap', url: 'https://www.openstreetmap.org/copyright' },
  ],
};

export const NSC: BuildingPlans = { buildingId: 'nsc', frame: { x: 193.4, z: -302.8, turn: -21.3 }, floors: [MAIN] };
