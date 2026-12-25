import { MAP_ALIASES } from '@/data/campus-overrides';
import type { SpotView } from '@/lib/service';
import type { Estimate } from '@/lib/types';

export interface FloorSummary {
  floor: string;
  level: number;
  spotIds: string[];
  estimate: Estimate;
  seats: number;
}

export interface BuildingSummary {
  buildingId: string;
  name: string;
  shortName?: string;
  multiFloor: boolean;
  floors: FloorSummary[];
  best: Estimate;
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

const pct = (e: Estimate): number => e.percent ?? -1;

function floorEstimate(views: SpotView[]): Estimate {
  const lib = views.find(v => v.spot.kind === 'library-floor');
  if (lib) return lib.estimate;
  return views.reduce((a, b) => (pct(b.estimate) > pct(a.estimate) ? b : a)).estimate;
}

function summarize(buildingId: string, views: SpotView[]): BuildingSummary {
  const { name, shortName } = (views.find(v => v.building.id === buildingId) ?? views[0]).building;

  const byFloor = new Map<string, SpotView[]>();
  for (const v of views) {
    // Aliased buildings' spots join `views` but never form floors of the target building.
    if (v.spot.kind === 'bookable-room' || v.building.id !== buildingId) continue;
    const list = byFloor.get(v.spot.floor) ?? [];
    list.push(v);
    byFloor.set(v.spot.floor, list);
  }
  const floors: FloorSummary[] = [...byFloor].map(([floor, fv]) => ({
    floor,
    level: floorLevel(floor, fv.find(v => v.spot.level !== undefined)?.spot.level),
    spotIds: fv.map(v => v.spot.id),
    estimate: floorEstimate(fv),
    seats: fv.reduce((s, v) => s + v.spot.seats, 0),
  }));
  floors.sort((a, b) => a.level - b.level);

  const open = floors.filter(f => f.estimate.status !== 'closed');
  const best = open.length
    ? open.reduce((a, b) => (pct(b.estimate) > pct(a.estimate) ? b : a)).estimate
    : (floors[0]?.estimate ?? views[0].estimate);

  const summary: BuildingSummary = { buildingId, name, multiFloor: floors.length >= 2, floors, best, views };
  if (shortName) summary.shortName = shortName;
  const rooms = views.find(v => v.rooms)?.rooms;
  if (rooms) summary.rooms = rooms;
  return summary;
}

/** Said wherever seat chances would be, when there are none to show because everything is closed. */
export const ALL_CLOSED_NOTE = 'Nothing looks open at this time. Pick another time to see seat chances.';

/** Whether every building is closed; false until there are any. */
export function allClosed(summaries: ReadonlyMap<string, BuildingSummary>): boolean {
  return summaries.size > 0 && [...summaries.values()].every(s => s.best.status === 'closed');
}

/** Groups views by physical building (MAP_ALIASES folds e.g. ivey into business). */
export function groupByBuilding(views: readonly SpotView[]): Map<string, BuildingSummary> {
  const groups = new Map<string, SpotView[]>();
  for (const v of views) {
    const id = MAP_ALIASES[v.building.id] ?? v.building.id;
    const list = groups.get(id) ?? [];
    list.push(v);
    groups.set(id, list);
  }
  return new Map([...groups].map(([id, vs]) => [id, summarize(id, vs)]));
}
