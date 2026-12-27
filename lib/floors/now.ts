// A floor as it is at one time: what its plan, its labels and the list beside it show. Pure.
import type { RoomStatus } from '@/lib/libcal/grid';
import type { BuildingSummary } from '@/lib/map/buildings';
import { nameWithin } from '@/lib/names';
import { crowdOn, spread, type Taken } from './crowd';
import { chanceByArea } from './heat';
import { roomNow, type RoomNow } from './rooms';
import type { FloorPlan } from './types';

/** A bookable room as it stands at that time. */
export interface FloorRoom extends RoomNow {
  eid: number;
  /** "Study Room 240", and what of it fits on the plan: "240". */
  name: string;
  short: string;
  seats: number;
  /** Its own booking page. Only with live times. */
  bookUrl?: string;
  /** Only these people may book it. */
  onlyFor?: string;
}

export interface FloorNow {
  plan: FloorPlan;
  /** The share of each area that is taken, and the chance (0-1) of a free seat there, by area id. Empty while the floor is closed. */
  taken: Taken;
  chances: ReadonlyMap<string, number>;
  rooms: FloorRoom[];
}

/** What stands for one thing on a floor plan wherever it can be pointed at: on the plan, on its label and in the list. */
export const areaKey = (id: string): string => `area/${id}`;
export const roomKey = (eid: number): string => `room/${eid}`;

/** The number people know a room by ("Study Room 240": "240", "Collaborative Table A": "Table A"), or all of its name. */
export function shortRoomName(name: string): string {
  const words = name.split(' ');
  const last = words[words.length - 1];
  if (/\d/.test(last)) return last;
  return last.length === 1 ? words.slice(-2).join(' ') : name;
}

/** The share of a floor's seats that is taken, area by area, at a local hour (0-24). */
export function takenOn(plan: FloorPlan, building: BuildingSummary, hour: number): Taken {
  // A building's summary can hold the spots of a neighbour that shares its place on the map.
  const own = building.views.filter(v => v.building.id === building.buildingId);
  return spread(plan, crowdOn(own, plan.floor, hour));
}

/** The bookable rooms on a floor at `at`, from their live times (null: there are none to go by). */
export function roomsOn(plan: FloorPlan, building: BuildingSummary, live: readonly RoomStatus[] | null, at: Date): FloorRoom[] {
  return plan.rooms.flatMap(({ eid }) => {
    const spot = building.views.find(v => v.spot.libcal?.eid === eid)?.spot;
    if (!spot) return [];
    const room = live?.find(r => r.eid === eid);
    const name = nameWithin(spot.name, building);
    return [{ eid, name, short: shortRoomName(name), seats: spot.seats, bookUrl: room?.bookUrl, onlyFor: spot.onlyFor, ...roomNow(room, at) }];
  });
}

export const floorNow = (plan: FloorPlan, taken: Taken, rooms: FloorRoom[]): FloorNow => ({ plan, taken, chances: chanceByArea(plan, taken), rooms });
