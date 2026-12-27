import { row } from '@/lib/floors/pieces';
import type { BuildingPlans, FloorPlan } from '@/lib/floors/types';

// Walls are from Campus Recreation's map, the benches and the counter from its photo of the Main Atrium. Jugo Juice is where its pictures of the new front entry show it.
// Guessed: how many benches there are, that the window counter has stools, and how big the glass room of Jugo Juice is. The Weight Room is left out.
const LEVEL_3: FloorPlan = {
  floor: 'Level 3',
  basis: 'plan',
  outline: [
    [-71, -27], [34.7, -26.9], [34.7, -24.9], [41, -24.9], [40.9, -20.7], [59.2, -20.6], [59.3, 8.5], [53.5, 8.5], [53.5, 13.1], [40.9, 13.1], [40.9, 15.4], [-15.4, 15.4],
    [-15.5, 43.1], [-44, 43.1], [-44, -14.2], [-71, -14.2],
  ],
  walls: [
    // The glass wall between the entrance and Jugo Juice.
    [-66.3, -26.9, -66.3, -24.4, 0.12], [-66.3, -20.8, -66.3, -14.3, 0.12],
    // The windows over the pool, and the columns in front of them.
    [-43.8, -17.8, -15.4, -17.8, 0.2], [-40.1, -18.2, -39.5, -18.2, 0.6], [-33.8, -18.2, -33.2, -18.2, 0.6], [-27.5, -18.2, -26.9, -18.2, 0.6], [-21.4, -18.2, -20.8, -18.2, 0.6],
    // Washrooms and squash courts.
    [-15.4, -18.9, -9.1, -18.9], [-9.1, -18.9, -9.1, -10.6], [-9.1, -9.2, -9.1, 13.5], [-15.4, -17.8, -15.4, 15.2], [2.9, -20, 2.9, 13.4, 0.5],
    // Elevators and stairs.
    [-47.8, -17.4, -47.8, -14.3], [-47.8, -17.4, -46.9, -17.4], [-45.1, -17.4, -44.1, -17.4], [-44.1, -17.8, -44.1, -14.3],
    [5, -21.2, 5, -18.4], [5, -21.2, 5.7, -21.2], [7.3, -21.2, 8, -21.2], [8, -21.2, 8, -18.4], [-3.1, -26.8, -3.1, -22.7], [8.8, -26.8, 8.8, -22.7], [34.7, -24.8, 34.7, -20.4],
  ],
  blocks: [
    { kind: 'desk', ring: [[-63, -24.6], [-58.4, -24.6], [-58.4, -18.6], [-63, -18.6]], label: 'Welcome Desk' },
    { kind: 'cafe', ring: [[-70.8, -20.4], [-68.9, -20.4], [-68.1, -19.6], [-68.1, -14.4], [-70.8, -14.4]], label: 'Jugo Juice' },
    { kind: 'solid', ring: [[-62.1, -17], [-58.6, -17], [-58.6, -14.4], [-62.1, -14.4]], label: 'Shop' },
    { kind: 'lift', ring: [[-47.6, -17.2], [-44.4, -17.2], [-44.4, -14.6], [-47.6, -14.6]], label: 'Elevator' },
    { kind: 'void', ring: [[-43.6, -17.4], [-15.9, -17.4], [-15.9, 42.7], [-43.6, 42.7]], label: 'Pool below' },
    { kind: 'washrooms', ring: [[-15.2, -18.8], [-9.3, -18.8], [-9.3, -4.3], [-15.2, -4.3]], label: 'Washrooms' },
    { kind: 'solid', ring: [[-15.2, -4.1], [-9.3, -4.1], [-9.3, 13.6], [2.8, 13.6], [2.8, 15], [-15.2, 15]] },
    { kind: 'void', ring: [[-6.8, -19.6], [2.5, -19.6], [2.5, 13.2], [-6.8, 13.2]], label: 'Squash courts below' },
    { kind: 'stairs', ring: [[-2.9, -26.6], [8.6, -26.6], [8.6, -22.9], [-2.9, -22.9]], label: 'Stairs' },
    { kind: 'lift', ring: [[5.2, -21], [7.8, -21], [7.8, -18.6], [5.2, -18.6]], label: 'Elevator' },
    { kind: 'solid', ring: [[9.8, -26.6], [34.4, -26.6], [34.4, -20.4], [9.8, -20.4]], label: 'Staff offices' },
    { kind: 'stairs', ring: [[35, -24.6], [40.6, -24.6], [40.6, -20.5], [35, -20.5]] },
    { kind: 'solid', ring: [[3.2, -18.3], [9.8, -18.3], [9.8, -20.2], [58.9, -20.2], [59, 8.2], [53.2, 8.2], [53.2, 12.8], [40.6, 12.8], [40.6, 15], [3.2, 15]], label: 'Gyms' },
  ],
  areas: [
    { id: 'counter', name: 'Counter along the tall windows', seating: 'bar', window: true, pieces: row(5, 5.2, 0, ['bar', -40.5, -26.2, 0, 5.2, 0.4, 4]) },
    { id: 'middle-benches', name: 'Benches down the middle of the atrium', seating: 'bench', pieces: row(5, 5.2, 0, ['sofa', -41.5, -22.8, 180, 1.9, 0.65, 2], ['sofa', -39.5, -22.8, 180, 1.9, 0.65, 2]) },
    { id: 'pool-benches', name: 'Benches by the pool windows', seating: 'bench', pieces: row(5, 6.25, 0, ['sofa', -43, -19, 180, 1.9, 0.65, 2], ['sofa', -41, -19, 180, 1.9, 0.65, 2]) },
  ],
  rooms: [],
  marks: [{ at: [-60.7, -26.5], label: 'Main entrance' }, { at: [-8.6, -24], label: 'Cardio machines' }],
  sources: [
    { name: "Campus Recreation's self-guided walking tour, with a map of each level", url: 'https://www.uwo.ca/campusrec/orientation/WSRC-Walking-Tour.pdf' },
    { name: 'Jugo Juice at the Rec Centre, Hospitality Services', url: 'https://food.uwo.ca/jugo-juice-rec' },
    { name: 'Pictures of the front entry renovation, 2026', url: 'https://www.uwo.ca/campusrec/news/2026/western_campus_recreation_renovation_update.html' },
  ],
};

export const REC_CENTRE: BuildingPlans = { buildingId: 'rec-centre', frame: { x: 96.2, z: 512.1, turn: -3.9 }, floors: [LEVEL_3] };
