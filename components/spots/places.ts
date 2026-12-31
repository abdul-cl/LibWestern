import { isFor, type Me } from '@/lib/access';
import { confidenceText } from '@/lib/confidence';
import type { RoomStatus } from '@/lib/libcal/grid';
import { type BuildingSummary, floorLevel, groupByBuilding } from '@/lib/map/buildings';
import { formatTime, hoursLine } from '@/lib/map/panel';
import { roomStatusAt } from '@/lib/map/rooms';
import { rankPlaces } from '@/lib/mobile/places';
import { nameWithin } from '@/lib/names';
import type { SpotView } from '@/lib/service';
import type { Estimate, Label } from '@/lib/types';

export interface FloorRow {
  id: string;
  floor: string;
  /** The spot's own name, where it says more than the floor: "Mustang Lounge". */
  spot: string | null;
  /** "Social Science undergraduates", when it isn't for everyone. */
  onlyFor?: string;
  /** Nor for the person looking, who gets no chance for it. */
  kept: boolean;
  percent: number | null;
  label: Label;
  /** How sure the estimate is; empty when closed. */
  estimate: string;
  why: string;
  /** Where its rooms are booked, while it is open: said in place of a seat chance. */
  bookAt?: string;
  /** Has the same `estimate` and `why` as the row above, so the page shows them once for both. */
  same: boolean;
}

export interface RoomRow {
  id: string;
  name: string;
  seats: string;
  status: 'Free' | 'Booked' | 'Closed' | 'Unknown';
  /** When that changes; empty when we don't know. */
  hours: string;
  /** "people with children", when not everyone may book it. */
  onlyFor?: string;
  /** Where to book it, while it still has free time that day. */
  bookUrl?: string;
}

export interface Rooms {
  rows: RoomRow[];
  /** "5 of 17 free", of those that anyone may book and whose bookings are known, or "17 rooms" when there are none of those. */
  count: string;
  /** Whether live bookings are known for this time. */
  known: boolean;
}

export interface Place {
  id: string;
  name: string;
  hours: string;
  open: boolean;
  best: Pick<Estimate, 'percent' | 'label'>;
  /** Who it is for, when nothing in it is for the person looking. */
  onlyFor?: string;
  floors: FloorRow[];
  rooms: Rooms | null;
}

const isRoom = (v: SpotView): boolean => v.spot.kind === 'bookable-room';

/** Reasons as one phrase: "Exam season, usually busy at this hour". */
function phrase(parts: readonly string[]): string {
  return parts.map((p, i) => (i > 0 && /^[A-Z][a-z]/.test(p) ? p[0].toLowerCase() + p.slice(1) : p)).join(', ');
}

/** "2nd" reads "2nd floor"; "Mezzanine", "Basement" and "Stacks 3" already say what they are. */
function floorText(floor: string): string {
  const text = floor.charAt(0) + floor.slice(1).toLowerCase();
  return /^(\d+(st|nd|rd|th)|(lower )?ground|main)$/i.test(floor) ? `${text} floor` : text;
}

/** What the spot's name adds to its floor and building, if anything: nothing for "Weldon 2nd Floor". */
function ownName({ spot, building }: SpotView): string | null {
  const own = nameWithin(spot.name, building);
  const floor = floorText(spot.floor).toLowerCase();
  if ([floor, building.name.toLowerCase()].some(s => s.includes(own.toLowerCase()))) return null;
  // The floor is said just before it.
  return own.toLowerCase().startsWith(`${floor} `) ? own.slice(floor.length + 1) : own;
}

function toFloorRow(v: SpotView, me: Me | undefined): Omit<FloorRow, 'same'> {
  const { percent, label, status, confidence, why } = v.estimate;
  const closed = status === 'closed';
  const toBook = v.spot.bookAt !== undefined && !closed;
  const row = { id: v.spot.id, floor: floorText(v.spot.floor), spot: ownName(v), onlyFor: v.spot.onlyFor, bookAt: toBook ? v.spot.bookAt : undefined };
  if (!isFor(v.spot, me)) return { ...row, kept: true, percent: null, label: 'Unknown', estimate: '', why: '' };
  return {
    ...row,
    kept: false,
    percent,
    label,
    estimate: closed || toBook ? '' : confidenceText(confidence),
    // The estimator only names an hour that is usually busy or usually quiet.
    why: toBook ? '' : why.length > 0 || closed ? phrase(why) : 'Neither busy nor quiet at this hour',
  };
}

/** A room as it stands at `at`, with its turn in the list: the lower the number, the sooner it comes. */
function toRoomRow(v: SpotView, at: Date, times: ReadonlyMap<number, RoomStatus>): [RoomRow, number] {
  const { percent, status, why } = v.estimate;
  const row = { id: v.spot.id, name: nameWithin(v.spot.name, v.building), seats: `${v.spot.seats} seats`, onlyFor: v.spot.onlyFor };
  if (status === 'closed') return [{ ...row, status: 'Closed', hours: phrase(why) }, Infinity];
  if (percent === null) return [{ ...row, status: 'Unknown', hours: '' }, Infinity];

  const found = v.spot.libcal && times.get(v.spot.libcal.eid);
  const { until, next } = found ? roomStatusAt(found, at) : { until: null, next: null };
  const bookUrl = until || next ? found?.bookUrl : undefined;
  if (percent > 0) return [{ ...row, status: 'Free', hours: until ? `Until ${formatTime(until)}` : '', bookUrl }, until ? -Date.parse(until) : -Infinity];
  const hours = next ? `Free at ${formatTime(next)}` : found ? 'Rest of the day' : '';
  return [{ ...row, status: 'Booked', hours, bookUrl }, next ? Date.parse(next) : Infinity];
}

/** As in the popup: the rooms free longest, then the ones that come free soonest, then the rest. */
function toRooms(views: readonly SpotView[], at: Date, times: ReadonlyMap<number, RoomStatus>): Rooms | null {
  if (views.length === 0) return null;
  const rows = views
    .map(v => toRoomRow(v, at, times))
    .sort(([, a], [, b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([row]) => row);
  const open = rows.filter(r => !r.onlyFor && r.status !== 'Unknown');
  const free = open.filter(r => r.status === 'Free').length;
  const known = rows.some(r => r.status !== 'Unknown');
  return { rows, count: open.length > 0 ? `${free} of ${open.length} free` : `${rows.length} ${rows.length === 1 ? 'room' : 'rooms'}`, known };
}

/** "Closed, opens 5 PM", with the reason if there is one and it is certain. */
function closedText(e: Estimate, at: Date): string {
  const line = hoursLine(e, at);
  return e.confidence === 'low' ? line : phrase([line, ...e.why]);
}

function toPlace({ views, best, hours, keptFor }: BuildingSummary, at: Date, times: ReadonlyMap<number, RoomStatus>, me: Me | undefined): Place {
  const { id, name } = views[0].building;
  if (best.status === 'closed') return { id, name, hours: closedText(best, at), open: false, best, floors: [], rooms: null };

  const level = (v: SpotView): number => floorLevel(v.spot.floor, v.spot.level);
  const turn = (v: SpotView): number => (!isFor(v.spot, me) ? 2 : v.spot.bookAt ? 1 : 0);
  // Top floor first: of the seats, then of the rooms to book, then of what is kept for others.
  const rows = views
    .filter(v => !isRoom(v))
    .sort((a, b) => turn(a) - turn(b) || level(b) - level(a) || (b.estimate.percent ?? -1) - (a.estimate.percent ?? -1))
    .map(v => toFloorRow(v, me));
  const floors = rows.map((r, i) => ({ ...r, same: i > 0 && !r.kept && r.estimate === rows[i - 1].estimate && r.why === rows[i - 1].why }));
  return { id, name, hours: hoursLine(hours, at), open: true, best, onlyFor: keptFor?.who, floors, rooms: toRooms(views.filter(isRoom), at, times) };
}

/**
 * Every building with its spots, ranked as in the phone list. Grouped by building first, because the map folds a building
 * inside another into one place, and here each needs its own hours. `times` are the rooms' free times by LibCal room id, and
 * `me` is who is looking.
 */
export function buildPlaces(views: readonly SpotView[], at: Date, times: ReadonlyMap<number, RoomStatus>, me?: Me): Place[] {
  const buildings = [...Map.groupBy(views, v => v.building.id).values()].map(own => {
    const [summary] = groupByBuilding(own, me).values();
    // No short name, so that equal chances sort by the official one, which is what this page shows.
    return { ...summary, shortName: undefined };
  });
  return rankPlaces(buildings).map(b => toPlace(b, at, times, me));
}
