// A floor as it is at one time: what its plan, its labels and the list beside it show. Pure.
import { isFor, keptFor, type KeptFor, type Me } from '@/lib/access';
import type { RoomStatus } from '@/lib/libcal/grid';
import type { BuildingSummary } from '@/lib/map/buildings';
import { nameWithin } from '@/lib/names';
import type { SpotView } from '@/lib/service';
import type { Estimate } from '@/lib/types';
import { spread, type Taken } from './crowd';
import { chanceByArea } from './heat';
import { spotOf } from './plan';
import { closedRoom, roomNow, type RoomNow } from './rooms';
import type { FloorPlan, PlanArea } from './types';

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

/** Who a part of the floor is kept for, and whether the person looking is one of them. */
export interface Limit extends KeptFor {
  mine: boolean;
  /** Where its rooms are booked. */
  bookAt?: string;
}

export interface FloorNow {
  plan: FloorPlan;
  /**
   * The share of each area that is taken, and the chance (0-1) of a free seat there, by area id. Without those that are closed,
   * or kept for others than the person looking.
   */
  taken: Taken;
  chances: ReadonlyMap<string, number>;
  /** The areas that aren't for everyone, by id. */
  limits: ReadonlyMap<string, Limit>;
  /** The areas that are closed while others are open, by id. */
  closed: ReadonlyMap<string, Estimate>;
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

/** The spots on a floor, each with the areas its seats are in. */
function spotsOn(plan: FloorPlan, building: BuildingSummary): [SpotView, PlanArea[]][] {
  const here = building.views.filter(v => v.spot.floor === plan.floor && v.spot.kind !== 'bookable-room');
  const spots = here.map(v => v.spot);
  return here.flatMap((view): [SpotView, PlanArea[]][] => {
    const areas = plan.areas.filter(a => spotOf(a, spots) === view.spot);
    return areas.length ? [[view, areas]] : [];
  });
}

/** The share of a floor's seats that is taken, area by area, at a local hour (0-24), as far as they are for `me`. */
export function takenOn(plan: FloorPlan, building: BuildingSummary, hour: number, me?: Me): Taken {
  return new Map(
    spotsOn(plan, building).flatMap(([view, areas]): [string, number][] => {
      const share = view.estimate.taken;
      if (share === undefined || !isFor(view.spot, me)) return [];
      // A class has all of a hall, or none of it.
      return view.spot.profile === 'lecture-hall' ? areas.map(a => [a.id, share]) : [...spread(areas, { share, noise: view.spot.noise, hour })];
    }),
  );
}

/** The areas of a floor that aren't for everyone. */
export function limitsOn(plan: FloorPlan, building: BuildingSummary, me?: Me): Map<string, Limit> {
  return new Map(
    spotsOn(plan, building).flatMap(([{ spot }, areas]): [string, Limit][] =>
      spot.onlyFor === undefined ? [] : areas.map(a => [a.id, { ...keptFor([spot]), mine: isFor(spot, me), ...(spot.bookAt ? { bookAt: spot.bookAt } : {}) }]),
    ),
  );
}

/** The areas of a floor that are closed while others that are for `me` are open. (Once all of them are closed, that is said of the floor.) */
export function closedOn(plan: FloorPlan, building: BuildingSummary, me?: Me): Map<string, Estimate> {
  const theirs = spotsOn(plan, building).filter(([{ spot }]) => isFor(spot, me));
  const closed = theirs.filter(([{ estimate }]) => estimate.status === 'closed');
  return new Map(closed.length < theirs.length ? closed.flatMap(([{ estimate }, areas]) => areas.map((a): [string, Estimate] => [a.id, estimate])) : []);
}

/** The bookable rooms on a floor at `at`, from their live times (null: there are none to go by). */
export function roomsOn(plan: FloorPlan, building: BuildingSummary, live: readonly RoomStatus[] | null, at: Date): FloorRoom[] {
  return plan.rooms.flatMap(({ eid }) => {
    const view = building.views.find(v => v.spot.libcal?.eid === eid);
    if (!view) return [];
    const { spot, estimate } = view;
    const room = live?.find(r => r.eid === eid);
    const name = nameWithin(spot.name, building);
    // Outside its library's hours a room has no times to book, which is not to say that it is booked.
    const now = estimate.status === 'closed' ? closedRoom(room, at) : roomNow(room, at);
    return [{ eid, name, short: shortRoomName(name), seats: spot.seats, bookUrl: room?.unlisted ? undefined : room?.bookUrl, onlyFor: spot.onlyFor, ...now }];
  });
}

export const floorNow = (plan: FloorPlan, taken: Taken, limits: FloorNow['limits'], rooms: FloorRoom[], closed: FloorNow['closed'] = new Map()): FloorNow => ({
  plan, taken, chances: chanceByArea(plan, taken), limits, closed, rooms,
});
