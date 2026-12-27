import { row } from '@/lib/floors/pieces';
import type { FloorPlan } from '@/lib/floors/types';
import { cubicles, WINDOW_TABLES } from './ground';
import { LOWER_GROUND_WALLS, OUTLINE } from './walls';

// Walls and study zones from the 2017 plan, the window tables from the Libraries' photo of them. The cubicles are laid out like those on the
// Ground floor: how many rows there are, the desks along the east wall and the tables on the west side are a guess.
export const LOWER_GROUND: FloorPlan = {
  floor: 'Lower Ground',
  basis: 'plan',
  outline: OUTLINE,
  walls: LOWER_GROUND_WALLS,
  blocks: [
    { kind: 'stairs', ring: [[-20.7, -20.6], [-17.8, -20.6], [-17.8, -13.7], [-20.7, -13.7]] },
    { kind: 'stairs', ring: [[-20.7, 13.8], [-17.8, 13.8], [-17.8, 20.6], [-20.7, 20.6]] },
    { kind: 'solid', ring: [[-17.7, -20.6], [-15.8, -20.6], [-15.8, -17.1], [-17.7, -17.1]] },
    { kind: 'solid', ring: [[-17.7, 17.2], [-15.8, 17.2], [-15.8, 20.6], [-17.7, 20.6]] },
    { kind: 'solid', ring: [[9.2, -20.6], [12.6, -20.6], [12.6, -18.4], [9.2, -18.4]] },
    { kind: 'solid', ring: [[12.7, -20.6], [20.5, -20.6], [20.5, -17.4], [15.1, -17.4], [15.1, -16.8], [12.7, -16.8]] },
    { kind: 'washrooms', ring: [[15.1, -17.2], [20.5, -17.2], [20.5, -5.7], [15.1, -5.7]], label: 'Washrooms' },
    { kind: 'room', ring: [[15.5, -5.5], [20.5, -5.5], [20.5, 2.3], [15.5, 2.3]], label: 'Staff' },
    { kind: 'solid', ring: [[15.3, 2.4], [20.5, 2.4], [20.5, 5.3], [15.3, 5.3]] },
    { kind: 'lift', ring: [[15.4, 5.5], [18, 5.5], [18, 11.4], [15.4, 11.4]], label: 'Elevators' },
    { kind: 'solid', ring: [[18.2, 5.5], [20.5, 5.5], [20.5, 15.5], [18.2, 15.5]] },
    { kind: 'solid', ring: [[12.2, 11.6], [18, 11.6], [18, 15.3], [12.2, 15.3]] },
    { kind: 'stairs', ring: [[12.2, 15.6], [20.5, 15.6], [20.5, 20.6], [12.2, 20.6]], label: 'Stairs' },
    { kind: 'solid', ring: [[8.7, 18.4], [12.1, 18.4], [12.1, 20.6], [8.7, 20.6]] },
  ],
  areas: [
    {
      id: 'window-cubicles', name: 'Cubicles towards the windows', seating: 'carrels', outlets: 'most',
      pieces: [...cubicles([-15.7, -11.95, -8.2, -4.45], -7.02, 6), ...cubicles([-15.7, -11.95, -8.2, -4.45], 1.28, 6)],
    },
    {
      id: 'elevator-cubicles', name: 'Cubicles towards the elevators', seating: 'carrels', outlets: 'most',
      pieces: [...cubicles([-0.7, 3.05, 6.8, 10.55], -7.02, 6), ...cubicles([-0.7, 3.05, 6.8, 10.55], 1.28, 6)],
    },
    {
      id: 'east-cubicles', name: 'Cubicles on the east side', seating: 'carrels', outlets: 'most',
      pieces: cubicles([-11.9, -7.8, -3.7, 0.4, 4.5, 8.6], -15.4, 5),
    },
    {
      id: 'wall-desks', name: 'Desks along the east wall', seating: 'carrels',
      pieces: row(12, 2, 0, ['desk', -14.5, -20.2, 0, 1.2, 0.65, 1]),
    },
    { id: 'window-tables', name: 'Tables by the big windows', seating: 'tables', window: true, pieces: WINDOW_TABLES },
    {
      id: 'west-tables', name: 'Tables on the west side', seating: 'tables',
      pieces: [...row(6, 4.4, 0, ['table', -15.4, 11.2, 90, 2, 1.1, 4], ['table', -15.4, 14.7, 90, 2, 1.1, 4]), ...row(4, 4.4, 0, ['table', -11, 18.4, 90, 2, 1.1, 4])],
    },
  ],
  rooms: [],
  sources: [
    { name: "Western Libraries' space master plan, 2017 (page 27)", url: 'https://www.lib.uwo.ca/files/spacemasterplan/spacemasterplan.pdf' },
    { name: "Taylor's study space page, with photos", url: 'https://www.lib.uwo.ca/taylor/studyspace.html' },
    { name: "Western Thrive's study spots, 2024", url: 'https://www.uwo.ca/se/thrive/blog/2024/my-top-5-study-spots-on-campus.html' },
  ],
};
