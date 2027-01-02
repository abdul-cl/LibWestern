import { type BuildingSummary, floorLevel } from '@/lib/map/buildings';
import { asciiSpaces, formatTime } from '@/lib/recommend';
import type { SpotView } from '@/lib/service';
import { addDaysISO, torontoParts } from '@/lib/time';
import type { Estimate } from '@/lib/types';

/** The spot that stands for a building: its first library floor on the lowest level, else its first view. */
export function mainSpot(summary: BuildingSummary): SpotView {
  const libs = summary.views.filter(v => v.spot.kind === 'library-floor');
  const own = libs.filter(v => v.building.id === summary.buildingId);
  const pool = own.length > 0 ? own : libs;
  if (pool.length === 0) return summary.views[0];
  const level = (v: SpotView) => floorLevel(v.spot.floor, v.spot.level);
  return pool.reduce((a, b) => (level(b) < level(a) ? b : a));
}

/** The spot a building's headline figure comes from: its best floor. */
export function headlineSpot(summary: BuildingSummary): SpotView {
  return summary.views.find(v => v.estimate === summary.best) ?? mainSpot(summary);
}

export { formatTime };

const dayFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Toronto', weekday: 'short', month: 'short', day: 'numeric' });
/** An overnight close up to this hour (Toronto, next day) reads without the day; before it, the night still counts as the evening. */
export const OVERNIGHT_UNTIL_MIN = 6 * 60;

/** "" for the viewed Toronto day, "tomorrow " for the next one, else "Mon, Jan 4, ". */
function dayPrefix(iso: string, viewedAt: Date): string {
  const d = new Date(iso);
  const date = torontoParts(d).dateISO;
  const today = torontoParts(viewedAt).dateISO;
  if (date === today) return '';
  if (date === addDaysISO(today, 1)) return 'tomorrow ';
  return `${asciiSpaces(dayFormat.format(d))}, `;
}

/** "tomorrow 7:30 AM": when something is, as seen at `viewedAt`. Midnight is said of the day it ends: "midnight", "tomorrow midnight". */
export function whenWords(iso: string, viewedAt: Date): string {
  const midnight = torontoParts(new Date(iso)).minutes === 0;
  return `${dayPrefix(midnight ? new Date(Date.parse(iso) - 1).toISOString() : iso, viewedAt)}${formatTime(iso)}`;
}

type Hours = Pick<Estimate, 'status' | 'opensAt' | 'closesAt'> & Partial<Pick<Estimate, 'confidence'>>;

/**
 * "Open until 9 PM", "Closed, opens tomorrow 7:30 AM" or "Hours unknown", from a spot's estimate, as seen at `viewedAt`.
 * "Probably closed" where the hours themselves are a guess.
 */
export function hoursLine(e: Hours, viewedAt: Date): string {
  if (e.status === 'unknown-hours') return 'Hours unknown';
  if (e.status === 'open') {
    if (!e.closesAt) return 'Open 24 hours';
    const prefix = dayPrefix(e.closesAt, viewedAt);
    const overnight = prefix === 'tomorrow ' && torontoParts(new Date(e.closesAt)).minutes < OVERNIGHT_UNTIL_MIN;
    return `Open until ${overnight ? '' : prefix}${formatTime(e.closesAt)}`;
  }
  const closed = e.confidence === 'low' ? 'Probably closed' : 'Closed';
  return e.opensAt ? `${closed}, opens ${whenWords(e.opensAt, viewedAt)}` : closed;
}

/** The line shown in place of live data when a building has no summary yet. */
export function liveDataNote(loading: boolean, error: string | null): string {
  return error ?? (loading ? 'Loading seat estimates' : "Couldn't load seat estimates");
}

const LOCAL_AT = /^(\d{4}-\d{2}-\d{2})[T ]\d{2}:\d{2}(?::\d{2})?$/;

/** The Toronto calendar date (YYYY-MM-DD) of the picked time, or of `now` when none is picked. */
export function roomsDate(at: string | null, now: Date = new Date()): string {
  if (at) {
    const local = LOCAL_AT.exec(at); // no zone: the API reads it as Toronto wall time
    if (local) return local[1];
    const d = new Date(at);
    if (!Number.isNaN(d.getTime())) return torontoParts(d).dateISO;
  }
  return torontoParts(now).dateISO;
}
