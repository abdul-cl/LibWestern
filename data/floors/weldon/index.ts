import type { BuildingPlans } from '@/lib/floors/types';
import { FOURTH } from './fourth';
import { GROUND } from './ground';
import { MAIN } from './main';
import { MEZZANINE } from './mezzanine';
import { SECOND } from './second';
import { THIRD } from './third';

export const WELDON: BuildingPlans = {
  buildingId: 'weldon',
  frame: { x: -18.7, z: -4.35, turn: -34.74 },
  floors: [GROUND, MAIN, MEZZANINE, SECOND, THIRD, FOURTH],
};
