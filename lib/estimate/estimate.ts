import type { OpenState } from '@/lib/hours';
import { PHASE_LABEL } from '@/lib/phase';
import { addDaysISO, fromTorontoLocal, torontoParts } from '@/lib/time';
import type { Confidence, DayType, Estimate, Label, Phase, Spot } from '@/lib/types';
import {
  BUSY_OCCUPANCY,
  FORECAST_MAX_POINTS,
  FORECAST_STEP_MS,
  LABEL_THRESHOLDS,
  LIVE_FADE_HOURS,
  LIVE_GAIN,
  LIVE_MAX_NUDGE,
  LIVE_REASON_MIN_NUDGE,
  MAX_OCCUPANCY,
  PHASE_MULTIPLIER,
  PROFILES,
  QUIET_OCCUPANCY,
} from './config';

export interface LiveSignal {
  /** Fraction of rooms booked at the time in question. */
  bookedRatio: number;
  /** Fraction normally booked at that time. */
  normalRatio: number;
  /** Hours between now and the time being estimated (0 for now). */
  hoursAhead: number;
}

export interface EstimateContext {
  at: Date;
  phase: Phase;
  dayType: DayType;
  halfHour: number;
  open: OpenState;
  signal?: LiveSignal;
  /** True when the building's hours are a best guess (no published source). */
  hoursApproximate?: boolean;
}

const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

/** The chance (0-100) that not all of the places you look at are taken, when `taken` (0-1) of them are. */
const chanceOf = (looks: number, taken: number): number => Math.round(100 * (1 - taken ** looks));

/**
 * The chance (0-100) of finding a seat where `taken` (0-1) of them are. A bigger floor gives you more places to look at,
 * but not in proportion: nobody walks past every seat, and seats fill up in groups. We count the square root of its seats.
 */
export function seatChance(seats: number, taken: number): number {
  return chanceOf(Math.sqrt(seats), taken);
}

/** Occupancy adjustment from live bookings: capped at +/-LIVE_MAX_NUDGE, fading to 0 by LIVE_FADE_HOURS. */
export function liveNudge(signal?: LiveSignal): number {
  if (!signal) return 0;
  const raw = clamp((signal.bookedRatio - signal.normalRatio) * LIVE_GAIN, -LIVE_MAX_NUDGE, LIVE_MAX_NUDGE);
  const fade = clamp(1 - signal.hoursAhead / LIVE_FADE_HOURS, 0, 1);
  return raw * fade || 0;
}

function labelFor(percent: number): Label {
  if (percent >= LABEL_THRESHOLDS.lots) return 'Lots of space';
  if (percent >= LABEL_THRESHOLDS.filling) return 'Filling up';
  if (percent >= LABEL_THRESHOLDS.tight) return 'Tight';
  return 'Very unlikely';
}

const APPROXIMATE_HOURS = 'Hours are approximate';

function lowered(c: Confidence): Confidence {
  return c === 'high' ? 'medium' : 'low';
}

function closedEstimate(why: string[], opensAt?: Date, confidence: Confidence = 'high'): Estimate {
  return {
    status: 'closed',
    percent: null,
    label: 'Closed',
    confidence,
    why,
    ...(opensAt ? { opensAt: opensAt.toISOString() } : {}),
  };
}

/** A spot closure is in effect on the Toronto date of `at` (`until` is inclusive). */
export function spotClosed(spot: Spot, at: Date): boolean {
  return !!spot.closed && (!spot.closed.until || torontoParts(at).dateISO <= spot.closed.until);
}

export function estimateSpot(spot: Spot, ctx: EstimateContext): Estimate {
  if (spot.closed && spotClosed(spot, ctx.at)) {
    // No opensAt: the building's next opening says nothing about when this spot reopens.
    return closedEstimate([spot.closed.reason]);
  }
  if (ctx.open.known && !ctx.open.open) {
    return ctx.hoursApproximate
      ? closedEstimate([APPROXIMATE_HOURS], ctx.open.opensAt, 'low')
      : closedEstimate([], ctx.open.opensAt);
  }

  if (spot.bookAt) {
    return {
      status: ctx.open.known ? 'open' : 'unknown-hours',
      percent: null,
      label: 'Unknown',
      confidence: 'low',
      why: ['Has to be booked'],
      ...(ctx.open.closesAt ? { closesAt: ctx.open.closesAt.toISOString() } : {}),
    };
  }

  const occ0 = PROFILES[spot.profile][ctx.dayType][ctx.halfHour] ?? 0;
  const nudge = liveNudge(ctx.signal);
  const occ = clamp(occ0 * PHASE_MULTIPLIER[ctx.phase] * (spot.floorWeight ?? 1) + nudge, 0, MAX_OCCUPANCY);
  // A hall has a class in it or it hasn't, so its seats are all taken or all free, and `occ` is how often it has one.
  const percent = spot.profile === 'lecture-hall' ? chanceOf(1, occ) : seatChance(spot.seats, occ);

  const why: string[] = [];
  const phaseLabel = PHASE_LABEL[ctx.phase];
  if (phaseLabel) why.push(phaseLabel);
  // The tolerance absorbs float error: (0.6 - 0.5) * 0.5 comes out just under 0.05.
  if (ctx.signal && Math.abs(nudge) >= LIVE_REASON_MIN_NUDGE - Number.EPSILON) why.push(`${Math.round(ctx.signal.bookedRatio * 100)}% of rooms here are booked`);
  if (occ0 >= BUSY_OCCUPANCY) why.push('Usually busy at this hour');
  else if (occ0 <= QUIET_OCCUPANCY) why.push('Usually quiet at this hour');

  const known = ctx.open.known;
  if (!known) why.push('Hours unknown');
  if (ctx.hoursApproximate) why.push(APPROXIMATE_HOURS);
  // Unknown or approximate hours each cost one confidence step, but never two.
  const confidence = known && !ctx.hoursApproximate ? spot.confidence : lowered(spot.confidence);
  return {
    status: known ? 'open' : 'unknown-hours',
    percent,
    label: labelFor(percent),
    confidence,
    why,
    taken: Math.round(occ * 1000) / 1000,
    ...(ctx.open.closesAt ? { closesAt: ctx.open.closesAt.toISOString() } : {}),
  };
}

/** Estimate for a bookable room from its live free/booked state (null = no live data). */
export function estimateBookable(free: boolean | null, open: OpenState): Estimate {
  if (open.known && !open.open) return closedEstimate([], open.opensAt);
  const status = open.known ? 'open' : 'unknown-hours';
  const closes = open.closesAt ? { closesAt: open.closesAt.toISOString() } : {};
  if (free === null) {
    return { status, percent: null, label: 'Unknown', confidence: 'low', why: ['Live bookings aren\'t available'], ...closes };
  }
  return free
    ? { status, percent: 100, label: 'Lots of space', confidence: 'high', why: [], ...closes }
    : { status, percent: 0, label: 'Very unlikely', confidence: 'high', why: [], ...closes };
}

/** Half-hourly estimates from `from` until close (or until Toronto midnight if not open at `from`), for a day at most. */
export function forecast(
  spot: Spot,
  from: Date,
  ctxAt: (d: Date) => EstimateContext,
  estimateAt: (ctx: EstimateContext) => Estimate = ctx => estimateSpot(spot, ctx),
): { at: string; percent: number | null; label: Label }[] {
  const first = ctxAt(from).open;
  // What never closes has no closing time.
  const end = first.known && first.open ? (first.closesAt?.getTime() ?? Infinity) : fromTorontoLocal(`${addDaysISO(torontoParts(from).dateISO, 1)} 00:00`).getTime();
  const points: { at: string; percent: number | null; label: Label }[] = [];
  for (let t = from.getTime(); t < end && points.length < FORECAST_MAX_POINTS; t += FORECAST_STEP_MS) {
    const at = new Date(t);
    const e = estimateAt(ctxAt(at));
    points.push({ at: at.toISOString(), percent: e.percent, label: e.label });
  }
  return points;
}
