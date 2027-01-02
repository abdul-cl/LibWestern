import { onMap } from '@/data/campus-overrides';
import { isFor, keptFor, type KeptFor, type Me, surelyFor } from '@/lib/access';
import type { SpotView } from '@/lib/service';
import type { Estimate, Label } from '@/lib/types';

export interface FloorSummary {
  floor: string;
  level: number;
  spotIds: string[];
  /** The best there is for the person looking. */
  estimate: Estimate;
  /** The one whose hours are those of all there is for them. */
  hours: Estimate;
  seats: number;
  /** Set when none of it is for them: who it is for. The estimate is then those people's. */
  keptFor?: KeptFor;
  /** Set when they may be among the people it is for, but it isn't certain. */
  unsure?: true;
  /** Set when all of it that is for them has to be booked: where. */
  bookAt?: string;
}

export interface BuildingSummary {
  buildingId: string;
  name: string;
  shortName?: string;
  multiFloor: boolean;
  floors: FloorSummary[];
  best: Estimate;
  /** The one whose hours are those of all there is for the person looking. */
  hours: Estimate;
  /** Set when nothing in it is for the person looking. */
  keptFor?: KeptFor;
  rooms?: { free: number; total: number; liveAvailable: boolean };
  views: SpotView[];
}

/** Vertical order of a floor from its name: basement -1, ground 0, mezzanine 0.5, "Nth" N-1; unknown names 0. */
export function floorLevel(floor: string, level?: number): number {
  if (level !== undefined) return level;
  const f = floor.trim().toLowerCase();
  if (/basement|lower/.test(f)) return -1;
  if (/mezzanine/.test(f)) return 0.5;
  if (/ground|main/.test(f)) return 0;
  const n = /^(\d+)/.exec(f);
  return n ? Number(n[1]) - 1 : 0;
}

/** What the colour of a floor or a building says. One that isn't for the person looking has none of its own. */
export const floorLabel = ({ estimate, keptFor }: Pick<FloorSummary, 'estimate' | 'keptFor'>): Label => (keptFor && estimate.label !== 'Closed' ? 'Unknown' : estimate.label);
export const placeLabel = ({ best, keptFor }: Pick<BuildingSummary, 'best' | 'keptFor'>): Label => floorLabel({ estimate: best, keptFor });

/** The one with the highest score: the first of equals. */
const most = (estimates: readonly Estimate[], score: (e: Estimate) => number): Estimate => estimates.reduce((a, b) => (score(b) > score(a) ? b : a));

/** What ranks a place with a chance: the chance, which comes in steps of 5, and of equals the emptier one. */
export const rankOf = ({ percent, taken = 0 }: Pick<Estimate, 'percent' | 'taken'>): number | null => (percent === null ? null : percent + 1 - taken);

/** The highest chance, else one that isn't known, else the closed one that opens first. */
const bestOf = (estimates: readonly Estimate[]): Estimate =>
  most(estimates, e => rankOf(e) ?? (e.status !== 'closed' ? -1 : e.opensAt ? -2 - Date.parse(e.opensAt) : -Infinity));

/** Together, places are open until the last one closes, and closed until the first one opens. */
function hoursOf(estimates: readonly Estimate[]): Estimate {
  const open = estimates.filter(e => e.status === 'open');
  return open.length ? most(open, e => (e.closesAt ? Date.parse(e.closesAt) : Infinity)) : bestOf(estimates);
}

function summarizeFloor(floor: string, views: SpotView[], me: Me | undefined): FloorSummary {
  const maybe = views.filter(v => isFor(v.spot, me));
  const sure = maybe.filter(v => surelyFor(v.spot, me));
  const theirs = sure.length ? sure : maybe;
  const bookAt = theirs.every(v => v.spot.bookAt) ? theirs[0]?.spot.bookAt : undefined;
  const estimates = (theirs.length ? theirs : views).map(v => v.estimate);
  return {
    floor,
    level: floorLevel(floor, views.find(v => v.spot.level !== undefined)?.spot.level),
    spotIds: views.map(v => v.spot.id),
    estimate: bestOf(estimates),
    hours: hoursOf(estimates),
    seats: views.reduce((s, v) => s + v.spot.seats, 0),
    ...(theirs.length ? {} : { keptFor: keptFor(views.map(v => v.spot)) }),
    ...(maybe.length && !sure.length ? { unsure: true as const } : {}),
    ...(bookAt ? { bookAt } : {}),
  };
}

function summarize(buildingId: string, views: SpotView[], me: Me | undefined): BuildingSummary {
  const { name, shortName } = (views.find(v => v.building.id === buildingId) ?? views[0]).building;
  const seats = views.filter(v => v.spot.kind !== 'bookable-room');
  const floors = [...Map.groupBy(seats, v => v.spot.floor)].map(([floor, on]) => summarizeFloor(floor, on, me)).sort((a, b) => a.level - b.level);
  const theirs = floors.filter(f => !f.keptFor);
  const sure = theirs.filter(f => !f.unsure);
  const shown = sure.length ? sure : theirs.length ? theirs : floors;
  const all = views.map(v => v.estimate); // where there are only rooms to book
  const best = bestOf(shown.length ? shown.map(f => f.estimate) : all);
  const hours = hoursOf(shown.length ? shown.map(f => f.hours) : all);

  const summary: BuildingSummary = { buildingId, name, multiFloor: floors.length >= 2, floors, best, hours, views };
  if (floors.length && !theirs.length) summary.keptFor = keptFor(seats.map(v => v.spot));
  if (shortName) summary.shortName = shortName;
  const rooms = views.find(v => v.rooms)?.rooms;
  if (rooms) summary.rooms = rooms;
  return summary;
}

/** Said wherever seat chances would be, when there are none to show because everything is closed. */
export const ALL_CLOSED_NOTE = 'Nothing looks open at this time. Pick another time to see seat chances.';

/** Whether every building is closed, or isn't for the person looking; false until there are any. */
export function allClosed(summaries: ReadonlyMap<string, BuildingSummary>): boolean {
  return summaries.size > 0 && [...summaries.values()].every(s => s.keptFor || s.best.status === 'closed');
}

/** Groups views by physical building (MAP_ALIASES folds the Business Library into the Ivey building, which it is in), as they are for `me`. */
export function groupByBuilding(views: readonly SpotView[], me?: Me): Map<string, BuildingSummary> {
  const groups = new Map<string, SpotView[]>();
  for (const v of views) {
    const id = onMap(v.building.id);
    const list = groups.get(id) ?? [];
    list.push(v);
    groups.set(id, list);
  }
  return new Map([...groups].map(([id, vs]) => [id, summarize(id, vs, me)]));
}
