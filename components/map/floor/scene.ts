import type { FloorNow } from '@/lib/floors/now';
import type { BuildingPlans } from '@/lib/floors/types';
import type { FreeArea } from '@/lib/floors/view';

/** The open floor, as the scene shows it. */
export interface FloorScene {
  /** Tells one building's floor from any other. */
  key: string;
  buildingId: string;
  frame: BuildingPlans['frame'];
  now: FloorNow;
  /** The part of the map nothing lies over, measured when asked. */
  free(): FreeArea;
}
