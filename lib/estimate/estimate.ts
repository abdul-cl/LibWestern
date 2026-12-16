import type { OpenState } from '@/lib/hours';
import { PHASE_LABEL } from '@/lib/phase';
import { addDaysISO, fromTorontoLocal, torontoParts } from '@/lib/time';
import type { Confidence, DayType, Estimate, Label, Phase, Spot } from '@/lib/types';
import {
  FIND_SCALE,
  LABEL_THRESHOLDS,
  LIVE_FADE_HOURS,
  LIVE_GAIN,
  LIVE_MAX_NUDGE,
  MAX_OCCUPANCY,
  PHASE_MULTIPLIER,
  PROFILES,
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

/** Probability (0-100) of finding a seat given seat count and occupancy fraction. */
export function seatChance(seats: number, occupancy: number): number {
  return Math.round(100 * (1 - Math.exp(-(seats * (1 - occupancy)) / FIND_SCALE)));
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

const APPROXIMATE_HOURS = 'Hours approximate';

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

export function estimateSpot(spot: Spot, ctx: EstimateContext): Estimate {
  if (spot.closed && (!spot.closed.until || torontoParts(ctx.at).dateISO <= spot.closed.until)) {
    // No opensAt: the building's next opening says nothing about when this spot reopens.
    return closedEstimate([spot.closed.reason]);
  }
  if (ctx.open.known && !ctx.open.open) {
    return ctx.hoursApproximate
      ? closedEstimate([APPROXIMATE_HOURS], ctx.open.opensAt, 'low')
      : closedEstimate([], ctx.open.opensAt);
  }

  const occ0 = PROFILES[spot.profile][ctx.dayType][ctx.halfHour] ?? 0;
  const nudge = liveNudge(ctx.signal);
  const occ = clamp(occ0 * PHASE_MULTIPLIER[ctx.phase] * (spot.floorWeight ?? 1) + nudge, 0, MAX_OCCUPANCY);
  const percent = seatChance(spot.seats, occ);

  const why: string[] = [];
  const phaseLabel = PHASE_LABEL[ctx.phase];
  if (phaseLabel) why.push(phaseLabel);
  if (ctx.signal && Math.abs(nudge) >= 0.05) why.push(`Rooms here ${Math.round(ctx.signal.bookedRatio * 100)}% booked`);
  if (occ0 >= 0.7) why.push('Usually busy at this hour');
  else if (occ0 <= 0.25) why.push('Usually quiet at this hour');

  const known = ctx.open.known;
  if (!known) why.push('Hours unavailable');
  if (ctx.hoursApproximate) why.push(APPROXIMATE_HOURS);
  // Unknown or approximate hours each cost one confidence step, but never two.
  const confidence = known && !ctx.hoursApproximate ? spot.confidence : lowered(spot.confidence);
  return {
    status: known ? 'open' : 'unknown-hours',
    percent,
    label: labelFor(percent),
    confidence,
    why,
    ...(ctx.open.closesAt ? { closesAt: ctx.open.closesAt.toISOString() } : {}),
  };
}

/** Estimate for a bookable room from its live free/booked state (null = no live data). */
export function estimateBookable(free: boolean | null, open: OpenState): Estimate {
  if (open.known && !open.open) return closedEstimate([], open.opensAt);
  const status = open.known ? 'open' : 'unknown-hours';
  const closes = open.closesAt ? { closesAt: open.closesAt.toISOString() } : {};
  if (free === null) {
    return { status, percent: null, label: 'Unknown', confidence: 'low', why: ['Live room data unavailable'], ...closes };
  }
  return free
    ? { status, percent: 100, label: 'Lots of space', confidence: 'high', why: [], ...closes }
    : { status, percent: 0, label: 'Very unlikely', confidence: 'high', why: [], ...closes };
}

const STEP_MS = 30 * 60 * 1000;
const MAX_POINTS = 48;

/** Half-hourly estimates from `from` until close (or until Toronto midnight if not open at `from`). */
export function forecast(
  spot: Spot,
  from: Date,
  ctxAt: (d: Date) => EstimateContext,
  estimateAt: (ctx: EstimateContext) => Estimate = ctx => estimateSpot(spot, ctx),
): { at: string; percent: number | null; label: Label }[] {
  const first = ctxAt(from).open;
  const end =
    first.known && first.open && first.closesAt
      ? first.closesAt
      : fromTorontoLocal(`${addDaysISO(torontoParts(from).dateISO, 1)} 00:00`);
  const points: { at: string; percent: number | null; label: Label }[] = [];
  for (let t = from.getTime(); t < end.getTime() && points.length < MAX_POINTS; t += STEP_MS) {
    const at = new Date(t);
    const e = estimateAt(ctxAt(at));
    points.push({ at: at.toISOString(), percent: e.percent, label: e.label });
  }
  return points;
}
