import { BUILDINGS } from '@/data/buildings';

/** Study room availability is offered from today through this many days ahead. */
export const ROOM_WINDOW_DAYS = 7;

/** LibCal location ids of the buildings with bookable rooms. */
export const ROOM_LIDS: readonly number[] = BUILDINGS.flatMap(b => (b.spacesLid === undefined ? [] : [b.spacesLid]));
