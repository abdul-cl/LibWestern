import type { BuildingPlans } from '@/lib/floors/types';
import { GROUND } from './ground';
import { LOWER_GROUND } from './lower-ground';
import { MAIN } from './main';
import { STACKS } from './stacks';

export const TAYLOR: BuildingPlans = {
  buildingId: 'taylor',
  frame: { x: 173.8, z: -358.65, turn: 69.05 },
  floors: [LOWER_GROUND, GROUND, MAIN, ...Object.values(STACKS)],
};
