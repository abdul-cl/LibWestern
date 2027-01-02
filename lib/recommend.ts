import { onMap } from '@/data/campus-overrides';
import { type Me, surelyFor } from '@/lib/access';
import type { RoomStatus } from '@/lib/libcal/grid';
import type { Building, Confidence, Estimate, Label, LatLng, Noise, Spot } from '@/lib/types';

export interface Candidate {
  spot: Spot;
  building: Building;
  estimate: Estimate;
  room?: RoomStatus;
}

export interface RecommendQuery {
  from?: LatLng;
  /** Somewhere to go instead of this building id: only places with space, in other buildings on the map, one per building. */
  awayFrom?: string;
  noise?: Noise;
  group?: number;
  outlets?: boolean;
  food?: boolean;
  noLibraries?: boolean;
  /** Who it is for: places kept for some students are left out for everyone else. */
  me?: Me;
  /** Default 5, max 20. */
  limit?: number;
}

export interface Recommendation {
  spotId: string;
  name: string;
  buildingId: string;
  score: number;
  walkMinutes: number | null;
  /** Why to go there, most useful first: ["lots of space", "quiet"]. The walk is not among them. */
  reasons: string[];
}

const DEFAULT_LIMIT = 5;
const MAX_LIMIT = 20;
const ALT_COUNT = 3;
const CONFIDENCE_WEIGHT: Record<Confidence, number> = { high: 1.0, medium: 0.85, low: 0.7 };
/** Labels worth walking to when a place is full. */
const HAS_SPACE: readonly Label[] = ['Lots of space', 'Some space'];

export const NOISE_TEXT: Record<Noise, string> = {
  silent: 'silent',
  quiet: 'quiet',
  social: 'talking is fine',
};

const EARTH_RADIUS_M = 6_371_000;
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Straight-line distance padded x1.3 for paths, at 80 m/min, rounded up, at least 1. */
export function walkMinutes(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  const metres = 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
  return Math.max(1, Math.ceil((metres * 1.3) / 80));
}

/** Newer ICU/CLDR puts U+202F or U+00A0 before AM/PM; keep user-facing strings plain ASCII. */
export function asciiSpaces(s: string): string {
  return s.replace(/[\u202f\u00a0]/g, ' ');
}

const clockFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Toronto', hour: 'numeric', minute: '2-digit' });

/** Toronto clock time of an ISO instant: "3 PM", "3:30 PM", "noon", "midnight" (12 AM and PM are easily misread). */
export function formatTime(iso: string): string {
  const text = asciiSpaces(clockFormat.format(new Date(iso))).replace(':00', '');
  if (text === '12 PM') return 'noon';
  return text === '12 AM' ? 'midnight' : text;
}

function locationOf(c: Candidate): LatLng {
  return c.spot.coords ?? c.building.coords;
}

/** A candidate known to have a seat chance. */
type Contender = Candidate & { estimate: Estimate & { percent: number } };

function eligible(c: Candidate, q: RecommendQuery): c is Contender {
  const { spot, building, estimate, room } = c;
  if (estimate.status === 'closed' || estimate.percent === null || estimate.percent < 15) return false;
  if (!surelyFor(spot, q.me)) return false;
  if (q.awayFrom !== undefined && (onMap(spot.buildingId) === onMap(q.awayFrom) || !HAS_SPACE.includes(estimate.label))) return false;
  if (q.noLibraries && building.isLibrary) return false;
  if (q.outlets && !spot.amenities.includes('outlets')) return false;
  if (q.food && !spot.amenities.includes('food-allowed')) return false;
  const group = q.group ?? 1;
  if (group > 1 && (spot.groupMax ?? Infinity) < group) return false;
  if (group > 1 && spot.noise === 'silent') return false;
  if (spot.kind === 'bookable-room' && (!room || !room.freeNow || room.capacity < group)) return false;
  return true;
}

function noiseTerm(want: Noise | undefined, have: Noise): number {
  if (!want) return 0;
  if (want === have) return 0.15;
  if ((want === 'silent' && have === 'social') || (want === 'social' && have === 'silent')) return -0.3;
  return 0;
}

function reasonsFor({ spot, estimate, room }: Contender): string[] {
  const reasons: string[] = [];
  // Only free rooms are contenders, and a room has to be booked first.
  if (spot.kind === 'bookable-room') {
    reasons.push(room?.freeUntil ? `free to book until ${formatTime(room.freeUntil)}` : 'free to book');
  } else {
    reasons.push(estimate.label.toLowerCase());
  }
  reasons.push(NOISE_TEXT[spot.noise]);
  if (spot.gem) reasons.push('lesser known');
  if (estimate.status === 'unknown-hours') reasons.push('hours unknown');
  return reasons;
}

/** Each building's best spot, given ranked `recs`. */
function onePerBuilding(recs: readonly Recommendation[]): Recommendation[] {
  const best = new Map<string, Recommendation>();
  for (const r of recs) if (!best.has(onMap(r.buildingId))) best.set(onMap(r.buildingId), r);
  return [...best.values()];
}

function rank(cands: readonly Candidate[], q: RecommendQuery, limit: number): Recommendation[] {
  const group = q.group ?? 1;
  const out: Recommendation[] = [];
  for (const c of cands) {
    if (!eligible(c, q)) continue;
    const { spot, estimate, room } = c;
    const walk = q.from ? walkMinutes(q.from, locationOf(c)) : null;
    const freeRoom = spot.kind === 'bookable-room' && !!room?.freeNow;

    const score =
      (estimate.percent / 100) * CONFIDENCE_WEIGHT[estimate.confidence] -
      (walk === null ? 0 : 0.02 * walk) +
      noiseTerm(q.noise, spot.noise) +
      (freeRoom && group > 1 ? 0.3 : 0) +
      (spot.gem ? 0.1 : 0);

    out.push({ spotId: spot.id, name: spot.name, buildingId: spot.buildingId, score, walkMinutes: walk, reasons: reasonsFor(c) });
  }

  out.sort(
    (a, b) =>
      b.score - a.score ||
      (a.walkMinutes ?? 0) - (b.walkMinutes ?? 0) ||
      (a.spotId < b.spotId ? -1 : a.spotId > b.spotId ? 1 : 0),
  );
  return (q.awayFrom === undefined ? out : onePerBuilding(out)).slice(0, limit);
}

export function recommend(cands: readonly Candidate[], q: RecommendQuery): Recommendation[] {
  const limit = Math.max(1, Math.min(MAX_LIMIT, Math.floor(q.limit ?? DEFAULT_LIMIT)));
  return rank(cands, q, limit);
}

/** Where to go instead of a packed spot: up to 3 other buildings with space, best first. */
export function alternativesFor(spotId: string, cands: readonly Candidate[]): Recommendation[] {
  const origin = cands.find(c => c.spot.id === spotId);
  return origin ? rank(cands, { from: locationOf(origin), awayFrom: origin.spot.buildingId }, ALT_COUNT) : [];
}
