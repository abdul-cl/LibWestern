import type { RoomStatus } from '@/lib/libcal/grid';
import type { Building, Confidence, Estimate, LatLng, Noise, Spot } from '@/lib/types';

export interface Candidate {
  spot: Spot;
  building: Building;
  estimate: Estimate;
  room?: RoomStatus;
}

export interface RecommendQuery {
  from?: LatLng;
  noise?: Noise;
  group?: number;
  outlets?: boolean;
  food?: boolean;
  noLibraries?: boolean;
  /** Default 5, max 20. */
  limit?: number;
}

export interface Recommendation {
  spotId: string;
  score: number;
  walkMinutes: number | null;
  reason: string;
}

const DEFAULT_LIMIT = 5;
const MAX_LIMIT = 20;
const ALT_COUNT = 3;
const CONFIDENCE_WEIGHT: Record<Confidence, number> = { high: 1.0, medium: 0.85, low: 0.7 };
const LABEL_PHRASE: Partial<Record<Estimate['label'], string>> = {
  'Lots of space': 'usually has space at this hour',
  'Filling up': 'some space likely',
  Tight: 'might be tight',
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

const freeUntilFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Toronto', hour: 'numeric', minute: '2-digit' });

/** Newer ICU/CLDR puts U+202F or U+00A0 before AM/PM; keep user-facing strings plain ASCII. */
export function asciiSpaces(s: string): string {
  return s.replace(/[\u202f\u00a0]/g, ' ');
}

function locationOf(c: Candidate): LatLng {
  return c.spot.coords ?? c.building.coords;
}

function eligible(c: Candidate, q: RecommendQuery): boolean {
  const { spot, building, estimate, room } = c;
  if (estimate.status === 'closed' || estimate.percent === null || estimate.percent < 15) return false;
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

function rank(cands: readonly Candidate[], q: RecommendQuery, limit: number): Recommendation[] {
  const group = q.group ?? 1;
  const out: Recommendation[] = [];
  for (const c of cands) {
    if (!eligible(c, q)) continue;
    const { spot, estimate, room } = c;
    const walk = q.from ? walkMinutes(q.from, locationOf(c)) : null;
    const freeRoom = spot.kind === 'bookable-room' && !!room?.freeNow;

    const score =
      ((estimate.percent as number) / 100) * CONFIDENCE_WEIGHT[estimate.confidence] -
      (walk === null ? 0 : 0.02 * walk) +
      noiseTerm(q.noise, spot.noise) +
      (freeRoom && group > 1 ? 0.3 : 0) +
      (spot.gem ? 0.1 : 0);

    const parts: string[] = [];
    if (walk !== null) parts.push(`${walk} min walk`);
    parts.push(spot.noise);
    if (freeRoom && room?.freeUntil) {
      parts.push(`free until ${asciiSpaces(freeUntilFormat.format(new Date(room.freeUntil)))}`);
    } else {
      const phrase = LABEL_PHRASE[estimate.label];
      if (phrase) parts.push(phrase);
    }
    if (spot.gem) parts.push('hidden gem');
    if (estimate.status === 'unknown-hours') parts.push('hours unknown');

    out.push({ spotId: spot.id, score, walkMinutes: walk, reason: parts.join(' · ') });
  }

  out.sort(
    (a, b) =>
      b.score - a.score ||
      (a.walkMinutes ?? 0) - (b.walkMinutes ?? 0) ||
      (a.spotId < b.spotId ? -1 : a.spotId > b.spotId ? 1 : 0),
  );
  return out.slice(0, limit);
}

export function recommend(cands: readonly Candidate[], q: RecommendQuery): Recommendation[] {
  const limit = Math.max(1, Math.min(MAX_LIMIT, Math.floor(q.limit ?? DEFAULT_LIMIT)));
  return rank(cands, q, limit);
}

/** Top 3 nearby spots with space, for a packed spot. Skips the spot itself and the rest of its building. */
export function alternativesFor(spotId: string, cands: readonly Candidate[]): Recommendation[] {
  const origin = cands.find(c => c.spot.id === spotId);
  if (!origin) return [];
  const pool = cands.filter(
    c =>
      c.spot.id !== spotId &&
      c.spot.buildingId !== origin.spot.buildingId &&
      (c.estimate.label === 'Lots of space' || c.estimate.label === 'Filling up'),
  );
  return rank(pool, { from: locationOf(origin) }, ALT_COUNT);
}
