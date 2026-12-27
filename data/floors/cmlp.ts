import type { BuildingPlans, FloorPlan } from '@/lib/floors/types';

// The atrium, its seats, the planter, the elevator and the stairs were measured in the panorama, which shows all of it; the outer walls are from the campus map.
// Guessed: how deep the rooms east of the atrium are, and how the stairs run.
const MAIN: FloorPlan = {
  floor: 'Main',
  basis: 'sketch',
  outline: [[-13.9, -18], [13.6, -18.1], [13.6, 18.2], [-13.8, 18.2]],
  walls: [
    // The glass front of the rooms and the glass door of the workshop.
    [-7.3, -8.4, -7.3, -3.8, 0.1], [-7.3, 1.5, -7.3, 4.2, 0.1], [-7.3, -1.8, -7.3, -1.2, 0.6],
  ],
  blocks: [
    { kind: 'solid', ring: [[-13.8, 5.4], [-12, 5.4], [-12, 18], [-13.8, 18]] },
    { kind: 'solid', ring: [[-13.8, 1], [-11.9, 1], [-11.9, 2.8], [-13.8, 2.8]], label: 'Plants' },
    { kind: 'solid', ring: [[-13.8, -5.4], [-12, -5.4], [-12, -4.3], [-13.8, -4.3]] },
    { kind: 'lift', ring: [[-12.9, -10.8], [-10.7, -10.8], [-10.7, -8.6], [-12.9, -8.6]], label: 'Elevator' },
    { kind: 'stairs', ring: [[-10.4, -17.6], [-7.4, -17.6], [-7.4, -9.6], [-10.4, -9.6]], label: 'Stairs' },
    { kind: 'solid', ring: [[-13.8, -17.8], [-10.7, -17.8], [-10.7, -11], [-13.8, -11]] },
    { kind: 'room', ring: [[-7.2, -17.9], [2, -17.9], [2, -1.4], [-7.2, -1.4]], label: 'Glass-walled room' },
    { kind: 'room', ring: [[-7.2, -1.2], [2, -1.2], [2, 6], [-7.2, 6]], label: 'Workshop' },
    { kind: 'solid', ring: [[-7.2, 6.2], [2, 6.2], [2, 18], [-7.2, 18]] },
    { kind: 'solid', ring: [[2.2, -17.9], [13.4, -17.9], [13.4, 18], [2.2, 18]] },
  ],
  areas: [
    {
      id: 'plant-wall', name: 'High tables along the plant wall', seating: 'bar', at: [-10.2, -1.6],
      pieces: [['bar', -13, -1.7, -90, 4.8, 0.75, 6]],
    },
    { id: 'high-table', name: 'High table for four', seating: 'tables', at: [-9.6, 4.2], pieces: [['table', -12.8, 4.1, 0, 1.2, 0.75, 4]] },
    { id: 'entrance-bench', name: 'Bench by the south doors', seating: 'bench', window: true, at: [-9.4, 11.6], pieces: [['sofa', -11.5, 11.6, -90, 3.2, 0.75, 4]] },
    { id: 'elevator-chairs', name: 'Armchairs by the elevator', seating: 'lounge', at: [-9.2, -7.4], pieces: [['armchair', -10, -9, 0, 0.75, 0.75, 1], ['armchair', -8.7, -9, 0, 0.75, 0.75, 1]] },
  ],
  rooms: [],
  marks: [{ at: [-9.7, 16.9], label: 'South entrance' }, { at: [-12.4, -6.8], label: 'To Spencer Engineering' }],
  sources: [
    { name: "Panorama of the atrium in Western's virtual tour, 2023", url: 'https://virtualtour.uwo.ca/uwo/engineering/aceb-atrium' },
    { name: "Western Engineering's page on the pavilion", url: 'https://www.eng.uwo.ca/departments-units/claudette-mackay-lassonde-pavilion/student-engagement.html' },
  ],
};

export const CMLP: BuildingPlans = { buildingId: 'cmlp', frame: { x: 7.5, z: 314.5, turn: -4 }, floors: [MAIN] };
