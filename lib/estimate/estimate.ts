import type { RoomState } from '@/lib/bookings';
import type { OpenState } from '@/lib/hours';
import { PHASE_LABEL } from '@/lib/phase';
import { formatTime } from '@/lib/recommend';
import { addDaysISO, fromTorontoLocal, torontoParts } from '@/lib/time';
import type { Confidence, DayType, Estimate, Label, Phase, Spot } from '@/lib/types';
import { chanceAt, logistic, logit, shownChance, toFives } from './chance';
import {
  EXAM_DAYS,
  FIRST_WEEKS,
  FORECAST_MAX_POINTS,
  FORECAST_STEP_MS,
  FREE_HALL,
  LABEL_THRESHOLDS,
  LIVE_FADE_HOURS,
  LIVE_GAIN,
  LIVE_MAX,
  LIVE_REASON_MIN,
  PROFILES,
  ROOMS_BOOKED,
  SEASONS,
  type Shift,
  SHIFT_HOURS,
  TABLES_REASON_MIN,
} from './config';

export interface LiveSignal {
  /** Fraction of the library's study rooms booked at the time in question. */
  bookedRatio: number;
  /** Hours between now and the time being estimated (0 for now). */
  hoursAhead: number;
}

export interface EstimateContext {
  at: Date;
  phase: Phase;
  /** Which week of classes it is, from 1. Left out outside a term. */
  week?: number;
  dayType: DayType;
  halfHour: number;
  open: OpenState;
  signal?: LiveSignal;
  /** What a lecture hall is booked for, where that is known. */
  room?: RoomState;
  /** An event has the place, which is why it is closed. */
  event?: boolean;
  /** When the building closes, where an event can close the place before that. */
  dayEnds?: Date;
  /** True when the building's hours are a best guess (no published source). */
  hoursApproximate?: boolean;
}

const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

/** What bookings say about how busy a library is, in log-odds: at most LIVE_MAX either way, fading to 0 by LIVE_FADE_HOURS. `usual`: how full it is at such a time. */
export function liveNudge(signal: LiveSignal | undefined, usual: number): number {
  if (!signal) return 0;
  const fade = clamp(1 - signal.hoursAhead / LIVE_FADE_HOURS, 0, 1);
  return clamp(LIVE_GAIN * (signal.bookedRatio - ROOMS_BOOKED * usual), -LIVE_MAX, LIVE_MAX) * fade || 0;
}

/** What a shift adds at a half hour. The small hours belong to the evening before. */
function shiftAt(shift: Shift | undefined, halfHour: number): number {
  if (!shift) return 0;
  const [morning, afternoon, evening] = SHIFT_HOURS;
  const hour = halfHour / 2;
  if (hour < 5 || hour >= evening) return shift[2];
  if (hour <= morning) return shift[0];
  const [from, to, i] = hour < afternoon ? [morning, afternoon, 0] : [afternoon, evening, 1];
  return shift[i] + ((shift[i + 1] - shift[i]) * (hour - from)) / (to - from);
}

/** How full a place of that kind usually is at such a time, in log-odds. */
function usually(profile: Spot['profile'], { phase, week, dayType, halfHour }: EstimateContext): number {
  const season = SEASONS[phase];
  const usual = (day: DayType, share = 1) => logit(clamp((PROFILES[profile][day][halfHour] ?? 0) * share, 0.01, 0.99));
  if (profile === 'lecture-hall') return usual(dayType, season.halls);
  if (profile === 'sports-centre') return usual(dayType, season.share);
  const first = week === undefined ? undefined : FIRST_WEEKS[week - 1];
  if (profile !== 'big-library' && profile !== 'small-library') {
    return usual(dayType, season.share) + (season.elsewhere ?? 0) + (first?.elsewhere ?? 0);
  }
  const base = season.exams ? usual('weekday') + EXAM_DAYS[dayType] : usual(dayType, season.share);
  return base + shiftAt(season.library, halfHour) + shiftAt(first?.library, halfHour);
}

const HOUR_MS = 3_600_000;

/** The chance (0-1) of a seat in a lecture hall whose bookings are known. With less than an hour before the next one it isn't worth going. */
const hallChance = ({ booked, until }: RoomState, at: Date): number => (booked ? 0 : until && until.getTime() - at.getTime() < HOUR_MS ? FREE_HALL / 2 : FREE_HALL);

/** What is said of how full a place usually is. */
function fullness(taken: number): string {
  const percent = toFives(taken);
  if (percent <= 5) return 'Usually nearly empty at this hour';
  return percent >= 95 ? 'Usually full at this hour' : `Usually about ${percent}% full at this hour`;
}

/** What is said of a lecture hall whose bookings are known. It can stand for its whole building, so it says what it is about. */
function hallWords({ booked, until }: RoomState): string {
  const when = until ? `until ${formatTime(until.toISOString())}` : 'for the rest of the day';
  return `The lecture hall is ${booked ? 'booked' : 'free'} ${when}, by Western's room calendar`;
}

/** What bookings say, when they change anything: more or less than is usual. */
const roomWords = ({ bookedRatio }: LiveSignal, nudge: number): string =>
  `${nudge < 0 ? 'Only ' : ''}${Math.round(bookedRatio * 100)}% of the study rooms are booked, ${nudge < 0 ? 'fewer' : 'more'} than usual`;

function labelFor(percent: number): Label {
  if (percent >= LABEL_THRESHOLDS.lots) return 'Lots of space';
  if (percent >= LABEL_THRESHOLDS.some) return 'Some space';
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

/** A spot closure is in effect on the Toronto date of `at` (`from` and `until` are inclusive). */
export function spotClosed({ closed }: Spot, at: Date): boolean {
  if (!closed) return false;
  const day = torontoParts(at).dateISO;
  return day >= (closed.from ?? '') && (!closed.until || day <= closed.until);
}

export function estimateSpot(spot: Spot, ctx: EstimateContext): Estimate {
  if (spot.closed && spotClosed(spot, ctx.at)) {
    // No opensAt: the building's next opening says nothing about when this spot reopens.
    return closedEstimate([spot.closed.reason]);
  }
  if (ctx.open.known && !ctx.open.open) {
    if (ctx.event) return closedEstimate(['Booked for an event'], ctx.open.opensAt);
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

  const hall = spot.profile === 'lecture-hall';
  const usual = usually(spot.profile, ctx) + (spot.pull ?? 0);
  const nudge = liveNudge(ctx.signal, logistic(usual - (spot.pull ?? 0)));
  // A hall has a class in it or it hasn't, so its seats are all taken or all free: what is taken is how often it has one.
  const taken = hall && ctx.room ? 1 - hallChance(ctx.room, ctx.at) : logistic(usual + nudge);
  const percent = shownChance(hall ? 1 - taken : chanceAt(taken, spot.atTables));

  const why: string[] = [];
  const phaseLabel = PHASE_LABEL[ctx.phase];
  if (phaseLabel) why.push(phaseLabel);
  if (!hall) why.push(fullness(logistic(usual)));
  else if (ctx.room) why.push(hallWords(ctx.room));
  else why.push(`Big halls at Western are in use about ${toFives(taken)}% of the time at this hour`);
  if (!hall && shownChance(chanceAt(taken)) - percent >= TABLES_REASON_MIN) why.push("Mostly shared tables, and half of people won't join a stranger");
  if (ctx.signal && Math.abs(nudge) >= LIVE_REASON_MIN) why.push(roomWords(ctx.signal, nudge));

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
    taken: Math.round(taken * 1000) / 1000,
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
  const { open: first, dayEnds } = ctxAt(from);
  // What never closes has no closing time. An event in the middle of the day isn't the end of it.
  const end = first.known && first.open ? ((dayEnds ?? first.closesAt)?.getTime() ?? Infinity) : fromTorontoLocal(`${addDaysISO(torontoParts(from).dateISO, 1)} 00:00`).getTime();
  const points: { at: string; percent: number | null; label: Label }[] = [];
  for (let t = from.getTime(); t < end && points.length < FORECAST_MAX_POINTS; t += FORECAST_STEP_MS) {
    const at = new Date(t);
    const e = estimateAt(ctxAt(at));
    points.push({ at: at.toISOString(), percent: e.percent, label: e.label });
  }
  return points;
}
