import { OVERNIGHT_UNTIL_MIN, roomsDate } from '@/lib/map/panel';
import { STATUS_COLORS } from '@/lib/map/theme';
import { formatDay } from '@/lib/map/time';
import type { ForecastPoint } from '@/lib/map/validate';
import { addDaysISO, fromTorontoLocal, torontoParts } from '@/lib/time';
import type { Label } from '@/lib/types';

const HALF_HOUR_MS = 30 * 60_000;
const HALF_DAY_MS = 24 * HALF_HOUR_MS;

/** One half hour of the day's strip. */
export interface Slot {
  /** When it starts (ms). */
  start: number;
  /** Seat chance; null while closed. */
  percent: number | null;
  label: Label;
}

export interface BestTime {
  slots: Slot[];
  /** The stretch to aim for, as slot indexes (`to` is exclusive). Null when any time is much like another. */
  best: { from: number; to: number } | null;
  /** The answer in one line. */
  summary: string;
}

type OpenSlot = Slot & { percent: number };
const isOpen = (s: Slot): s is OpenSlot => s.percent !== null;

const isLabel = (s: string): s is Label => s in STATUS_COLORS;

/** Points below the day's best that are still as good: the numbers are rough. */
const NEAR = 5;

/** When a day ends (the next morning), as in the hours line. */
const DAY_ENDS = `${String(OVERNIGHT_UNTIL_MIN / 60).padStart(2, '0')}:00`;

/**
 * The points as clock half hours: an estimate holds for the half hour its instant falls in. Those over by `now` are left
 * out, and they stop where the day ends, so a place open round the clock never points to tomorrow morning.
 */
function daySlots(points: readonly ForecastPoint[], now: Date | null): Slot[] {
  if (points.length === 0) return [];
  const nextDay = addDaysISO(torontoParts(new Date(points[0].at)).dateISO, 1);
  const end = fromTorontoLocal(`${nextDay} ${DAY_ENDS}`).getTime();
  return points
    .map(p => ({
      start: Math.floor(Date.parse(p.at) / HALF_HOUR_MS) * HALF_HOUR_MS,
      percent: p.percent,
      label: isLabel(p.label) ? p.label : ('Unknown' as const),
    }))
    .filter(s => s.start < end && (now === null || s.start + HALF_HOUR_MS > now.getTime()));
}

/** The first run of good slots that lasts an hour, else the first good half hour. */
function bestStretch(slots: readonly Slot[], floor: number): { from: number; to: number } | null {
  const good = (i: number) => i < slots.length && (slots[i].percent ?? -1) >= floor;
  let short: { from: number; to: number } | null = null;
  for (let from = 0; from < slots.length; from++) {
    if (!good(from)) continue;
    let to = from + 1;
    while (good(to)) to++;
    if (to - from > 1) return { from, to };
    short ??= { from, to };
  }
  return short;
}

/** ", but closed 2 to 5:30 PM" for a day with a time in the middle when it is closed, such as for an event. */
function breakText(slots: readonly Slot[]): string {
  const from = slots.findIndex(s => !isOpen(s));
  if (from < 0) return '';
  const to = slots.findIndex((s, i) => i > from && isOpen(s));
  return `, but closed ${clockRange(slots[from].start, slots[to].start)}`;
}

/** What a forecast says about when to go. `now` is null when it is for a picked time. */
export function bestTime(points: readonly ForecastPoint[], now: Date | null): BestTime {
  const all = daySlots(points, now);
  const open = all.filter(isOpen);
  if (open.length === 0) {
    const closed = all.some(s => s.label === 'Closed');
    return { slots: [], best: null, summary: `${closed ? 'Closed' : 'No estimate'} for the rest of the day` };
  }

  const slots = all.slice(all.findIndex(isOpen), all.findLastIndex(isOpen) + 1);
  const opensLater = !isOpen(all[0]);
  const top = open.reduce((a, b) => (b.percent > a.percent ? b : a));
  const even =
    top.label === 'Very unlikely' ||
    open.every(s => s.label === 'Lots of space') ||
    open.every(s => s.percent >= top.percent - NEAR);
  const best = even ? null : bestStretch(slots, top.percent - NEAR);
  if (best === null) {
    return { slots, best, summary: `${top.label === 'Very unlikely' ? 'Packed' : top.label} ${opensLater ? 'once it opens' : 'for the rest of the day'}${breakText(slots)}` };
  }

  const start = slots[best.from].start;
  const end = slots[best.to - 1].start + HALF_HOUR_MS;
  const started = best.from === 0 && !opensLater && now !== null;
  const when = started ? `now, until ${clockText(end)}` : clockRange(start, end);
  return { slots, best, summary: `Quietest ${when}${top.label === 'Tight' ? ', but still tight' : ''}` };
}

function clock(ms: number): { time: string; half: 'AM' | 'PM' | null } {
  const { minutes } = torontoParts(new Date(ms));
  if (minutes === 0) return { time: 'midnight', half: null };
  if (minutes === 720) return { time: 'noon', half: null };
  const hour = Math.floor(minutes / 60);
  const past = minutes % 60;
  return { time: `${hour % 12 || 12}${past ? `:${String(past).padStart(2, '0')}` : ''}`, half: hour < 12 ? 'AM' : 'PM' };
}

function clockText(ms: number): string {
  const { time, half } = clock(ms);
  return half ? `${time} ${half}` : time;
}

/** "7 to 9 PM", "10:30 AM to noon": Toronto clock times, with AM or PM said once when they share it within half a day. */
export function clockRange(from: number, to: number): string {
  const a = clock(from);
  const b = clock(to);
  return `${a.half !== null && a.half === b.half && to - from < HALF_DAY_MS ? a.time : clockText(from)} to ${clockText(to)}`;
}

/** The strip in words, one stretch per status: "Lots of space 10 AM to noon, some space noon to 2 PM". */
export function spokenStrip(slots: readonly Slot[]): string {
  const parts: string[] = [];
  for (let from = 0; from < slots.length; ) {
    let to = from + 1;
    while (to < slots.length && slots[to].label === slots[from].label) to++;
    const label = parts.length === 0 ? slots[from].label : slots[from].label.toLowerCase();
    parts.push(`${label} ${clockRange(slots[from].start, slots[to - 1].start + HALF_HOUR_MS)}`);
    from = to;
  }
  return parts.join(', ');
}

/** The widest a half hour is drawn, and the space between two (px). */
export const SLOT_MAX_PX = 20;
export const SLOT_GAP_PX = 2;
/** The narrowest the strip gets (px): inside a 300px popup, with a little to spare. */
const STRIP_MIN_PX = 256;
/** Room for the widest label, "midnight", and the least space from one label to the next. */
const TICK_PX = 50;
const TICK_GAP_PX = 6;

/** Which slots to name under the strip: whole hours, as often as their labels fit even at its narrowest. */
export function hourTicks(slots: readonly Slot[]): { index: number; text: string }[] {
  const pitch = Math.min((STRIP_MIN_PX + SLOT_GAP_PX) / slots.length, SLOT_MAX_PX + SLOT_GAP_PX);
  const every = [1, 2, 3, 4].find(hours => hours * 2 * pitch >= TICK_PX + TICK_GAP_PX) ?? 6;
  const ticks = slots.flatMap((s, index) =>
    torontoParts(new Date(s.start)).minutes % (every * 60) === 0 && index * pitch + TICK_PX <= STRIP_MIN_PX ? [{ index, text: clockText(s.start) }] : [],
  );
  return ticks.length > 0 || slots.length === 0 ? ticks : [{ index: 0, text: clockText(slots[0].start) }];
}

/** "Best time today", "Best time tomorrow" or "Best time on Mon, Jan 4", by the Toronto day looked at. */
export function bestTimeTitle(at: string | null, now: Date): string {
  const today = torontoParts(now).dateISO;
  const day = roomsDate(at, now);
  if (day === today) return 'Best time today';
  return day === addDaysISO(today, 1) ? 'Best time tomorrow' : `Best time on ${formatDay(day)}`;
}
