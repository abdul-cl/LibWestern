import { BUILDINGS } from '@/data/buildings';
import { HOLIDAYS } from '@/data/calendar';
import { STATIC_SCHEDULES } from '@/data/hours';
import { LIBCAL_ROOMS } from '@/data/rooms.generated';
import { SPOTS } from '@/data/spots';
import { bookedAt, lessBookings } from '@/lib/bookings';
import {
  estimateBookable,
  estimateSpot,
  forecast,
  spotClosed,
  type EstimateContext,
  type LiveSignal,
} from '@/lib/estimate/estimate';
import { openState, staticLookup, type HoursLookup, type OpenState } from '@/lib/hours';
import { bookedRatio, fetchGrid, summarizeRooms, type GridResult, type RoomStatus } from '@/lib/libcal/grid';
import { fetchLibcalHoursCached, libcalLookup, type HoursMap } from '@/lib/libcal/hours';
import { phaseAt, weekOfClasses } from '@/lib/phase';
import { ROOM_WINDOW_DAYS } from '@/lib/roomWindow';
import {
  alternativesFor,
  recommend,
  type Candidate,
  type Recommendation,
  type RecommendQuery,
} from '@/lib/recommend';
import { addDaysISO, dayTypeOf, fromTorontoLocal, torontoParts, type TorontoParts } from '@/lib/time';
import type { Building, DayType, Estimate, HoursRef, LatLng, LibcalRoom, Phase, Spot } from '@/lib/types';

export interface Deps {
  fetchGrid: typeof fetchGrid;
  fetchHours: () => Promise<HoursMap | null>;
  now: () => Date;
  /** Catalogue overrides, for tests. Default to the curated data. */
  spots?: readonly Spot[];
  buildings?: readonly Building[];
  rooms?: readonly LibcalRoom[];
}

export const defaultDeps: Deps = {
  fetchGrid,
  fetchHours: fetchLibcalHoursCached,
  now: () => new Date(),
};

export interface SpotView {
  spot: Spot & { coords: LatLng };
  building: { id: string; name: string; shortName?: string };
  estimate: Estimate;
  /** 'low' when its hours are approximate or could not be determined for the requested date. */
  hoursConfidence: 'high' | 'low';
  rooms?: { free: number; total: number; liveAvailable: boolean };
  alternatives?: Recommendation[];
}

export interface SpotDetail extends SpotView {
  forecast: ReturnType<typeof forecast>;
  roomStatuses?: RoomStatus[];
}

/** A requested time at most this far behind now still counts as now. */
const PAST_GRACE_MS = 5 * 60_000;
const HOUR_MS = 3_600_000;

interface Entry {
  spot: Spot;
  building: Building;
  estimate: Estimate;
  hoursConfidence: 'high' | 'low';
  room?: RoomStatus;
  rooms?: { free: number; total: number; liveAvailable: boolean };
}

interface DayInfo {
  phase: Phase;
  week?: number;
  dayType: DayType;
}

/** Everything one request shares: catalogue, hours, and each spaces lid's grid (fetched once). */
interface RequestContext {
  at: Date;
  now: Date;
  spots: readonly Spot[];
  buildings: ReadonlyMap<string, Building>;
  hoursMap: HoursMap | null;
  /** What kind of day a Toronto date is, looked up once per request. */
  dayInfo: (parts: TorontoParts) => DayInfo;
  roomsByLid: (lid: number) => readonly LibcalRoom[];
  statusesByLid: (lid: number) => RoomStatus[] | null;
  /** Booked share of that lid's grid from `t`, shared by every floor of the library. */
  ratioAt: (lid: number, t: Date) => number | null;
}

function hoursLookupFor(hours: HoursRef, hoursMap: HoursMap | null): HoursLookup {
  if (hours.source === 'libcal') return libcalLookup(hoursMap, hours.lid);
  const schedule = STATIC_SCHEDULES[hours.scheduleId];
  return schedule ? staticLookup(schedule) : () => 'unknown';
}

/** True for a static schedule marked approximate. */
function hoursApproximate(hours: HoursRef): boolean {
  return hours.source === 'static' && STATIC_SCHEDULES[hours.scheduleId]?.approximate === true;
}

function gridWindowOpen(at: Date, now: Date): boolean {
  if (at.getTime() < now.getTime() - PAST_GRACE_MS) return false;
  const today = torontoParts(now).dateISO;
  const day = torontoParts(at).dateISO;
  return day >= today && day <= addDaysISO(today, ROOM_WINDOW_DAYS);
}

async function safeGrid(deps: Deps, lid: number, dateISO: string): Promise<GridResult> {
  try {
    return await deps.fetchGrid(lid, dateISO);
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : String(e) };
  }
}

async function safeHours(deps: Deps): Promise<HoursMap | null> {
  try {
    return await deps.fetchHours();
  } catch {
    return null;
  }
}

async function buildContext(at: Date, deps: Deps): Promise<RequestContext> {
  const now = deps.now();
  const spots = deps.spots ?? SPOTS;
  const buildings = new Map((deps.buildings ?? BUILDINGS).map(b => [b.id, b]));
  const allRooms = deps.rooms ?? LIBCAL_ROOMS;

  const lids = [...new Set([...buildings.values()].flatMap(b => (b.spacesLid ? [b.spacesLid] : [])))];
  const dateISO = torontoParts(at).dateISO;
  const fetchGrids = gridWindowOpen(at, now);
  const [hoursMap, results] = await Promise.all([
    safeHours(deps),
    Promise.all(fetchGrids ? lids.map(lid => safeGrid(deps, lid, dateISO)) : []),
  ]);
  const grids = new Map<number, GridResult>(fetchGrids ? lids.map((lid, i) => [lid, results[i]]) : []);

  const roomsByLid = (lid: number) => allRooms.filter(r => r.lid === lid);
  const statusCache = new Map<number, RoomStatus[] | null>();
  /** Null: there are no live bookings to go by, which on a day that is not open for booking yet is not to say that all is booked. */
  const statusesByLid = (lid: number): RoomStatus[] | null => {
    if (!statusCache.has(lid)) {
      const g = grids.get(lid);
      const listed = g?.ok ? summarizeRooms(g.slots, roomsByLid(lid), at, now).filter(r => !r.unlisted) : [];
      statusCache.set(lid, listed.length > 0 ? listed : null);
    }
    return statusCache.get(lid) ?? null;
  };
  const days = new Map<string, DayInfo>();
  const dayInfo = (parts: TorontoParts): DayInfo => {
    let info = days.get(parts.dateISO);
    if (!info) {
      info = { phase: phaseAt(parts.dateISO), week: weekOfClasses(parts.dateISO), dayType: dayTypeOf(parts, HOLIDAYS) };
      days.set(parts.dateISO, info);
    }
    return info;
  };
  const ratios = new Map<string, number | null>();
  const ratioAt = (lid: number, t: Date): number | null => {
    const key = `${lid}:${t.getTime()}`;
    let ratio = ratios.get(key);
    if (ratio === undefined) {
      const g = grids.get(lid);
      ratio = g?.ok ? bookedRatio(g.slots, t) : null;
      ratios.set(key, ratio);
    }
    return ratio;
  };
  return { at, now, spots, buildings, hoursMap, dayInfo, roomsByLid, statusesByLid, ratioAt };
}

/** The estimate context for one spot's building at instant `t`. */
function contextAt(rc: RequestContext, spot: Spot, building: Building, t: Date): EstimateContext {
  const parts = torontoParts(t);
  const hours = spot.hours ?? building.hours;
  const lookup = hoursLookupFor(hours, rc.hoursMap);
  const room = bookedAt(spot.id, t);
  // A lecture hall with a class in it is open, and full. An atrium with an event in it is closed to everyone else.
  const atrium = room !== undefined && spot.profile !== 'lecture-hall';
  const open: OpenState = openState(atrium ? lessBookings(lookup, spot.id) : lookup, t);
  const without = atrium ? openState(lookup, t) : undefined;
  const event = room?.booked === true && without?.open === true;
  let signal: LiveSignal | undefined;
  if (spot.kind === 'library-floor' && building.spacesLid !== undefined) {
    const ratio = rc.ratioAt(building.spacesLid, t);
    if (ratio !== null) {
      signal = {
        bookedRatio: ratio,
        hoursAhead: Math.max(0, (t.getTime() - rc.now.getTime()) / HOUR_MS),
      };
    }
  }
  return {
    at: t,
    ...rc.dayInfo(parts),
    halfHour: parts.halfHour,
    open,
    ...(hoursApproximate(hours) ? { hoursApproximate: true } : {}),
    ...(signal ? { signal } : {}),
    ...(room && !atrium ? { room } : {}),
    ...(event ? { event } : {}),
    ...(without?.open && without.closesAt ? { dayEnds: without.closesAt } : {}),
  };
}

function buildEntries(rc: RequestContext): Entry[] {
  const entries: Entry[] = [];
  for (const spot of rc.spots) {
    const building = rc.buildings.get(spot.buildingId);
    if (!building) continue;
    const ctx = contextAt(rc, spot, building, rc.at);
    const hours = spot.hours ?? building.hours;
    const hoursConfidence: Entry['hoursConfidence'] =
      hoursApproximate(hours) || hoursLookupFor(hours, rc.hoursMap)(torontoParts(rc.at).dateISO) === 'unknown' ? 'low' : 'high';

    // A closed bookable room falls through to estimateSpot, which handles `closed` first.
    if (spot.kind === 'bookable-room' && !spotClosed(spot, rc.at)) {
      const statuses = spot.libcal ? rc.statusesByLid(spot.libcal.lid) : null;
      const room = statuses?.find(r => r.eid === spot.libcal?.eid);
      entries.push({
        spot,
        building,
        estimate: estimateBookable(room ? room.freeNow : null, ctx.open),
        hoursConfidence,
        ...(room ? { room } : {}),
      });
      continue;
    }

    const entry: Entry = { spot, building, estimate: estimateSpot(spot, ctx), hoursConfidence };
    if (spot.kind === 'library-floor' && building.spacesLid !== undefined) {
      const statuses = rc.statusesByLid(building.spacesLid);
      entry.rooms = {
        free: statuses ? statuses.filter(r => r.freeNow).length : 0,
        total: rc.roomsByLid(building.spacesLid).length,
        liveAvailable: statuses !== null,
      };
    }
    entries.push(entry);
  }
  return entries;
}

/** Nobody is sent to a place that closes sooner than this. */
const TOO_LATE_MS = 30 * 60_000;

function toCandidates(entries: Entry[], at: Date): Candidate[] {
  const staysOpen = ({ estimate: { closesAt } }: Entry) => closesAt === undefined || Date.parse(closesAt) - at.getTime() >= TOO_LATE_MS;
  return entries.filter(staysOpen).map(e => ({ spot: e.spot, building: e.building, estimate: e.estimate, ...(e.room ? { room: e.room } : {}) }));
}

function toView(e: Entry, candidates: Candidate[]): SpotView {
  const view: SpotView = {
    spot: { ...e.spot, coords: e.spot.coords ?? e.building.coords },
    building: {
      id: e.building.id,
      name: e.building.name,
      ...(e.building.shortName ? { shortName: e.building.shortName } : {}),
    },
    estimate: e.estimate,
    hoursConfidence: e.hoursConfidence,
  };
  if (e.rooms) view.rooms = e.rooms;
  if (e.estimate.label === 'Tight' || e.estimate.label === 'Very unlikely') {
    view.alternatives = alternativesFor(e.spot.id, candidates);
  }
  return view;
}

/** True iff some free block of the room covers instant `t`. */
export function freeAt(room: RoomStatus, t: Date): boolean {
  const ms = t.getTime();
  return room.freeBlocks.some(b => new Date(b.start).getTime() <= ms && ms < new Date(b.end).getTime());
}

export async function getSpotsView(at: Date, deps: Deps = defaultDeps): Promise<SpotView[]> {
  const entries = buildEntries(await buildContext(at, deps));
  const candidates = toCandidates(entries, at);
  return entries.map(e => toView(e, candidates));
}

export async function getSpotDetail(id: string, at: Date, deps: Deps = defaultDeps): Promise<SpotDetail | null> {
  if (!(deps.spots ?? SPOTS).some(s => s.id === id)) return null;
  const rc = await buildContext(at, deps);
  const entries = buildEntries(rc);
  const entry = entries.find(e => e.spot.id === id);
  if (!entry) return null;

  const { spot, building } = entry;
  const detail: SpotDetail = {
    ...toView(entry, toCandidates(entries, at)),
    forecast: forecast(
      spot,
      at,
      t => contextAt(rc, spot, building, t),
      spot.kind === 'bookable-room'
        ? ctx =>
            spotClosed(spot, ctx.at)
              ? estimateSpot(spot, ctx)
              : estimateBookable(entry.room ? freeAt(entry.room, ctx.at) : null, ctx.open)
        : undefined,
    ),
  };
  if (spot.kind === 'library-floor' && building.spacesLid !== undefined) {
    const statuses = rc.statusesByLid(building.spacesLid);
    if (statuses) detail.roomStatuses = statuses;
  } else if (entry.room) {
    detail.roomStatuses = [entry.room];
  }
  return detail;
}

export async function getRooms(
  lid: number,
  dateISO: string,
  deps: Deps = defaultDeps,
): Promise<{ liveAvailable: boolean; rooms: RoomStatus[] }> {
  const now = deps.now();
  const grid = await safeGrid(deps, lid, dateISO);
  if (!grid.ok) return { liveAvailable: false, rooms: [] };
  const at = dateISO === torontoParts(now).dateISO ? now : fromTorontoLocal(`${dateISO} 00:00`);
  const rooms = (deps.rooms ?? LIBCAL_ROOMS).filter(r => r.lid === lid);
  return { liveAvailable: true, rooms: summarizeRooms(grid.slots, rooms, at, now) };
}

/** Null when `fromSpotId` names no known spot. */
export async function getRecommendations(
  q: RecommendQuery & { fromSpotId?: string },
  at: Date,
  deps: Deps = defaultDeps,
): Promise<Recommendation[] | null> {
  const { fromSpotId, ...query } = q;
  let from = query.from;
  if (fromSpotId !== undefined) {
    const origin = (deps.spots ?? SPOTS).find(s => s.id === fromSpotId);
    const building = origin && (deps.buildings ?? BUILDINGS).find(b => b.id === origin.buildingId);
    if (!origin || !building) return null;
    from = origin.coords ?? building.coords;
  }
  const rc = await buildContext(at, deps);
  return recommend(toCandidates(buildEntries(rc), at), { ...query, ...(from ? { from } : {}) });
}
