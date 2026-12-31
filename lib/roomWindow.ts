import { BUILDINGS } from '@/data/buildings';

/**
 * Study room availability is asked for from today through this many days ahead. Western opens a day for booking about two
 * weeks before it, a library's hours permitting, so towards the end of this there may be none yet.
 */
export const ROOM_WINDOW_DAYS = 14;

/** LibCal location ids of the buildings with bookable rooms. */
export const ROOM_LIDS: readonly number[] = BUILDINGS.flatMap(b => (b.spacesLid === undefined ? [] : [b.spacesLid]));
