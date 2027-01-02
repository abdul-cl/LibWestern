import type { RoomStatus } from '@/lib/libcal/grid';
import type { CampusArea, CampusBuilding, CampusData, CampusRoad } from '@/lib/map/types';
import type { Recommendation } from '@/lib/recommend';
import type { SpotView } from '@/lib/service';

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
// An unparsable instant would make the time formatters throw while rendering.
const isInstant = (v: unknown): boolean => isStr(v) && !Number.isNaN(Date.parse(v));
const optional = (v: unknown, check: (v: unknown) => boolean): boolean => v === undefined || check(v);
const listOf = (v: unknown, check: (v: unknown) => boolean, min = 0): boolean => Array.isArray(v) && v.length >= min && v.every(check);
const oneOf =
  (...values: string[]) =>
  (v: unknown): boolean =>
    isStr(v) && values.includes(v);

function keep<T>(items: unknown[], valid: (v: unknown) => boolean, what: string): T[] {
  const kept = items.filter(valid);
  if (kept.length < items.length) console.warn(`Skipped ${items.length - kept.length} malformed ${what}`);
  return kept as T[];
}

/** `body[key]` with its malformed entries skipped; null when it is not a list or none of its entries are usable. */
function entries<T>(body: unknown, key: string, valid: (v: unknown) => boolean): T[] | null {
  const items = isObj(body) ? body[key] : undefined;
  if (!Array.isArray(items)) return null;
  const kept = keep<T>(items, valid, key);
  return items.length > 0 && kept.length === 0 ? null : kept;
}

const isStatus = oneOf('open', 'closed', 'unknown-hours');
const isLabel = oneOf('Lots of space', 'Some space', 'Tight', 'Very unlikely', 'Closed', 'Unknown');
const isConfidence = oneOf('low', 'medium', 'high');
const isKind = oneOf('library-floor', 'bookable-room', 'informal');

const isAccess = (v: unknown): boolean => isObj(v) && optional(v.programs, p => listOf(p, isStr, 1)) && optional(v.level, oneOf('undergraduate', 'graduate')) && optional(v.some, s => s === true);

function isView(v: unknown): boolean {
  if (!isObj(v) || !isObj(v.spot) || !isObj(v.building) || !isObj(v.estimate)) return false;
  const { spot: s, building: b, estimate: e } = v;
  return (
    isStr(s.id) &&
    isStr(s.name) &&
    isStr(s.buildingId) &&
    isStr(s.floor) &&
    isKind(s.kind) &&
    isNum(s.seats) &&
    isStr(s.noise) &&
    listOf(s.amenities, isStr) &&
    optional(s.vibe, x => listOf(x, isStr)) &&
    optional(s.level, isNum) &&
    optional(s.libcal, x => isObj(x) && isNum(x.lid) && isNum(x.eid)) &&
    optional(s.onlyFor, isStr) &&
    optional(s.access, isAccess) &&
    optional(s.bookAt, isStr) &&
    isStr(b.id) &&
    isStr(b.name) &&
    optional(b.shortName, isStr) &&
    isStatus(e.status) &&
    (e.percent === null || isNum(e.percent)) &&
    isLabel(e.label) &&
    isConfidence(e.confidence) &&
    listOf(e.why, isStr) &&
    optional(e.taken, isNum) &&
    optional(e.opensAt, isInstant) &&
    optional(e.closesAt, isInstant)
  );
}

const isRoomCount = (v: unknown): boolean => isObj(v) && isNum(v.free) && isNum(v.total) && isBool(v.liveAvailable);
const isRecommendation = (v: unknown): boolean =>
  isObj(v) &&
  isStr(v.spotId) &&
  isStr(v.name) &&
  isStr(v.buildingId) &&
  isNum(v.score) &&
  (v.walkMinutes === null || isNum(v.walkMinutes)) &&
  listOf(v.reasons, isStr);

/** The spot without any optional part that is malformed: the spot itself is still worth showing. */
function tidyView(view: SpotView): SpotView {
  const { rooms, alternatives, ...rest } = view;
  const out: SpotView = rest;
  if (rooms !== undefined) {
    if (isRoomCount(rooms)) out.rooms = rooms;
    else console.warn('Skipped a malformed room count');
  }
  if (alternatives !== undefined && Array.isArray(alternatives)) out.alternatives = keep<Recommendation>(alternatives, isRecommendation, 'alternatives');
  return out;
}

/** The spots of a /api/spots body, or null when the response is unusable. */
export function parseSpotsBody(body: unknown): SpotView[] | null {
  return entries<SpotView>(body, 'spots', isView)?.map(tidyView) ?? null;
}

export interface ForecastPoint {
  at: string;
  percent: number | null;
  label: string;
}

export function parseForecast(body: unknown): ForecastPoint[] | null {
  return entries<ForecastPoint>(body, 'forecast', p => isObj(p) && isInstant(p.at) && (p.percent === null || isNum(p.percent)) && isStr(p.label));
}

const isRoom = (r: unknown): boolean =>
  isObj(r) &&
  isNum(r.eid) &&
  isStr(r.name) &&
  isNum(r.capacity) &&
  isBool(r.freeNow) &&
  (r.freeUntil === null || isInstant(r.freeUntil)) &&
  (r.nextFreeAt === null || isInstant(r.nextFreeAt)) &&
  listOf(r.freeBlocks, b => isObj(b) && isInstant(b.start) && isInstant(b.end)) &&
  isStr(r.bookUrl) &&
  optional(r.unlisted, isBool);

export function parseRooms(body: unknown): { rooms: RoomStatus[]; liveAvailable: boolean } | null {
  const rooms = entries<RoomStatus>(body, 'rooms', isRoom);
  return rooms && { rooms, liveAvailable: (body as Obj).liveAvailable !== false };
}

export function parseRecommendations(body: unknown): Recommendation[] | null {
  return entries<Recommendation>(body, 'recommendations', isRecommendation);
}

const isPoint = (p: unknown): boolean => Array.isArray(p) && p.length === 2 && p.every(isNum);
const isRing = (r: unknown): boolean => listOf(r, isPoint, 3);

const isBuilding = (b: unknown): boolean =>
  isObj(b) &&
  isStr(b.osmId) &&
  isRing(b.ring) &&
  optional(b.holes, h => listOf(h, isRing)) &&
  isNum(b.height) &&
  isNum(b.levels) &&
  isBool(b.campus) &&
  optional(b.name, isStr) &&
  optional(b.buildingId, isStr);
const isRoadKind = oneOf('major', 'minor', 'path');
const isRoad = (r: unknown): boolean => isObj(r) && isRoadKind(r.kind) && isNum(r.width) && listOf(r.line, isPoint, 2);
const isAreaKind = oneOf('grass', 'pitch', 'water', 'campus');
const isArea = (a: unknown): boolean => isObj(a) && isAreaKind(a.kind) && isRing(a.ring);

function isBounds(b: unknown): boolean {
  if (!isObj(b)) return false;
  const { minX, maxX, minZ, maxZ } = b;
  return isNum(minX) && isNum(maxX) && isNum(minZ) && isNum(maxZ) && minX < maxX && minZ < maxZ;
}

/** True when a /campus.json body has the parts the scene needs (entries are checked by parseCampus). */
export function isCampusData(body: unknown): body is CampusData {
  return isObj(body) && isBounds(body.bounds) && Array.isArray(body.buildings) && Array.isArray(body.roads) && Array.isArray(body.areas);
}

/** A /campus.json body with its malformed entries skipped, or null when there is no map to draw. */
export function parseCampus(body: unknown): CampusData | null {
  if (!isCampusData(body)) return null;
  const buildings = entries<CampusBuilding>(body, 'buildings', isBuilding);
  if (!buildings) return null;
  return {
    ...body,
    buildings,
    roads: keep<CampusRoad>(body.roads, isRoad, 'roads'),
    areas: keep<CampusArea>(body.areas, isArea, 'areas'),
  };
}
