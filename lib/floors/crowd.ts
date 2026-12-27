// How the share of a floor that is taken spreads over its areas. Pure.
//
// People don't fill a floor evenly: a carrel at a window goes long before a bench in a hallway. How much sooner comes from
// places where somebody counted, as log-odds, so that it matters most on a half-full floor and fades as everything fills up,
// which is what the counts show too.
//  [Weldon22] Western Libraries, Weldon Renovated Space Assessment Report, 2022: 33 rounds in an exam period, 23 zones
//             https://www.lib.uwo.ca/files/research/Weldon%20Renovated%20Space%20Assessment%20Report.pdf
//  [UCL25]    Izmir Tunahan and others, From motion to meaning, 2025: 1.3 million readings of desk sensors in one library
//             https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12319776/
//  [Pitt19]   Hillman Library Fourth Floor Usage and Space Analysis, 2019: 39 days of head counts on a quiet floor
//             https://library.pitt.edu/sites/default/files/pdf/assessment/Hillman%20Library%20Fourth%20Floor%20Usage%20and%20Space%20Analysis.pdf
//  [Khoo16]   Khoo and others, A Really Nice Spot, College & Research Libraries 77(1), 2016
//             https://distantreader.org/stacks/journals/crl/crl-16490.pdf
// The sizes below are ours, set to give about the differences those counts found. Even the best model there is ([UCL25], 24
// facts about each desk) is right about a seat only 72% of the time.
import type { SpotView } from '@/lib/service';
import type { Noise } from '@/lib/types';
import { areaSeats } from './plan';
import type { FloorPlan, PlanArea, Seating } from './types';

/** How much of a floor is taken (0-1): its open seats, and its lecture hall. Null without an estimate, or without any. */
export interface Crowd {
  seats: number | null;
  hall: number | null;
  /** How loud the floor is. */
  noise: Noise;
  /** Local hour of the day, 0-24. */
  hour: number;
}

/**
 * People who come alone make a place out of more than a seat. Tables look full with half to two thirds of their seats taken
 * [Khoo16], and people don't sit down with strangers at a six-seat table [Weldon22]; a carrel is simply taken or free.
 */
const PLACES_PER_SEAT: Record<Seating, number> = { tables: 0.6, booths: 0.5, bench: 0.6, bar: 0.9, carrels: 1, lounge: 1, lecture: 1 };

/** Places a person alone would sit down at, for each seat of an area. */
export const placesPerSeat = (area: PlanArea): number => PLACES_PER_SEAT[area.seating];

const LOUDNESS: Record<Noise, number> = { silent: 0, quiet: 1, social: 2 };

/** How much sooner (above 0) or later than the rest of its floor an area fills, by what it is. */
function pullOf(area: PlanArea, floor: Noise): number {
  const noise = area.noise ?? floor;
  let pull = 0;
  // 79% against 25 to 40% for group tables [Khoo16]; the first to fill, past 100%, on a quiet floor [Pitt19].
  if (area.seating === 'carrels') pull += 0.4;
  // Chairs on their own had 50% taken where tables had 31% [Weldon22], but on a quiet floor they never passed 30% [Pitt19].
  if (area.seating === 'lounge') pull += noise === 'social' ? 0.4 : -0.7;
  // 3% where tables had 31% [Weldon22].
  if (area.seating === 'bench') pull -= 1.5;
  // With outlets 1.3 to 1.6 times as full as the same furniture without [Weldon22].
  if (area.outlets === 'most') pull += 0.2;
  if (area.outlets === 'none') pull -= 0.3;
  // The same tables with the same outlets: 31% in the window alcoves, 22% in the middle [Weldon22]. With a view 55%, without 43% [UCL25].
  if (area.window) pull += 0.35;
  // Quiet desks 50%, those in the noise 40% [UCL25].
  pull += 0.3 * Math.sign(LOUDNESS[floor] - LOUDNESS[noise]);
  if (area.draw) pull += area.draw === 'first' ? 0.4 : -0.4;
  return pull;
}

const logit = (p: number): number => Math.log(p / (1 - p));
const logistic = (x: number): number => 1 / (1 + Math.exp(-x));
const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

/** The hours the four counted shares stand for: 8 to 10, 11 to 1, 2 to 4 and 5 to 7 o'clock. */
const COUNTED_AT = [9, 12, 15, 18];

function countedAt(counted: NonNullable<PlanArea['counted']>, hour: number): number {
  const h = clamp(hour, COUNTED_AT[0], COUNTED_AT[3]);
  const i = Math.min(2, COUNTED_AT.findLastIndex(c => c <= h));
  const t = (h - COUNTED_AT[i]) / (COUNTED_AT[i + 1] - COUNTED_AT[i]);
  return counted[i] + (counted[i + 1] - counted[i]) * t;
}

/** Where an area was counted, that says this much of how soon it fills, and what it is the rest. */
const COUNT_WEIGHT = 0.8;

const placesIn = (area: PlanArea): number => areaSeats(area) * placesPerSeat(area);

/** How much sooner each area fills than its floor does at that hour. */
function pulls(areas: readonly PlanArea[], { noise, hour }: Crowd): number[] {
  const full = areas.map(a => (a.counted ? clamp(countedAt(a.counted, hour) / placesPerSeat(a), 0.02, 0.97) : null));
  const counted = areas.flatMap((a, i) => (full[i] === null ? [] : [{ full: full[i], places: placesIn(a) }]));
  const places = counted.reduce((s, c) => s + c.places, 0);
  const usual = places ? logit(counted.reduce((s, c) => s + c.full * c.places, 0) / places) : 0;
  return areas.map((a, i) => {
    const byKind = pullOf(a, noise);
    const share = full[i];
    return share === null ? byKind : COUNT_WEIGHT * (logit(share) - usual) + (1 - COUNT_WEIGHT) * byKind;
  });
}

/** The share of each area's places that is taken (0-1), by area id. Areas without an estimate are left out. */
export type Taken = ReadonlyMap<string, number>;

/** Spreads the share of a floor that is taken over its areas, so that together they come to that share again. */
export function spread(plan: FloorPlan, crowd: Crowd): Taken {
  const taken = new Map<string, number>();
  if (crowd.hall !== null) for (const a of plan.areas) if (a.seating === 'lecture') taken.set(a.id, crowd.hall);
  const share = crowd.seats;
  if (share === null) return taken;
  const areas = plan.areas.filter(a => a.seating !== 'lecture');
  const pull = pulls(areas, crowd);
  // Seats that not everyone may use aren't in the floor's estimate. They fill along with the rest.
  const open = areas.map((a, i) => ({ places: a.onlyFor ? 0 : placesIn(a), pull: pull[i] }));
  const all = open.reduce((s, a) => s + a.places, 0);
  let [lo, hi] = [-12, 12];
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    const at = open.reduce((s, a) => s + a.places * logistic(mid + a.pull), 0);
    if (at < share * all) lo = mid;
    else hi = mid;
  }
  areas.forEach((a, i) => taken.set(a.id, logistic((lo + hi) / 2 + pull[i])));
  return taken;
}

/** The crowd on one floor of a building, from the estimates of the spots there. */
export function crowdOn(views: readonly SpotView[], floor: string, hour: number): Crowd {
  const here = views.filter(v => v.spot.floor === floor && v.spot.kind !== 'bookable-room');
  const halls = here.filter(v => v.spot.profile === 'lecture-hall');
  const open = here.find(v => v.spot.profile !== 'lecture-hall');
  return {
    seats: open?.estimate.taken ?? null,
    hall: halls[0]?.estimate.taken ?? null,
    noise: (open ?? halls[0])?.spot.noise ?? 'social',
    hour,
  };
}
