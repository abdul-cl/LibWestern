import { type BuildingSummary, floorLevel } from '@/lib/map/buildings';
import { asciiSpaces } from '@/lib/recommend';
import type { SpotView } from '@/lib/service';
import { addDaysISO, torontoParts } from '@/lib/time';
import type { Estimate } from '@/lib/types';

export type PanelEvent = { type: 'hover' | 'select' | 'close' | 'empty'; id?: string | null };

/** Which building's panel is open. Hover is sticky: leaving a building (hover null) keeps the panel open. */
export function panelOpenState(prev: string | null, event: PanelEvent): string | null {
  switch (event.type) {
    case 'hover':
      return event.id ? event.id : prev;
    case 'select':
      return event.id ?? null;
    default:
      return null;
  }
}

/** The spot that stands for a building: its first library floor on the lowest level, else its first view. */
export function mainSpot(summary: BuildingSummary): SpotView {
  const libs = summary.views.filter(v => v.spot.kind === 'library-floor');
  const own = libs.filter(v => v.building.id === summary.buildingId);
  const pool = own.length > 0 ? own : libs;
  if (pool.length === 0) return summary.views[0];
  const level = (v: SpotView) => floorLevel(v.spot.floor, v.spot.level);
  return pool.reduce((a, b) => (level(b) < level(a) ? b : a));
}

const timeFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Toronto', hour: 'numeric', minute: '2-digit' });

/** Toronto clock time of an ISO instant, e.g. "3:00 PM". */
export function formatTime(iso: string): string {
  return asciiSpaces(timeFormat.format(new Date(iso)));
}

interface Point {
  percent: number | null;
}

/** SVG path through the points (0-100 percent, spread over the width); null points break the line. */
export function sparklinePath(points: Point[], width: number, height: number): string {
  const n = points.length;
  const parts: string[] = [];
  let pen = false;
  points.forEach((p, i) => {
    if (p.percent === null) {
      pen = false;
      return;
    }
    const x = (n > 1 ? (i / (n - 1)) * width : 0).toFixed(1);
    const y = (height - (Math.min(100, Math.max(0, p.percent)) / 100) * height).toFixed(1);
    const next = points[i + 1];
    if (pen) parts.push(`L${x} ${y}`);
    else if (next && next.percent !== null) parts.push(`M${x} ${y}`);
    else parts.push(`M${x} ${y}L${x} ${y}`); // a lone point still draws a dot
    pen = true;
  });
  return parts.join('');
}

/** The highest non-null point (the earliest on a tie). */
export function bestPoint(points: Point[]): { index: number; percent: number } | null {
  let best: { index: number; percent: number } | null = null;
  points.forEach((p, i) => {
    if (p.percent !== null && (best === null || p.percent > best.percent)) best = { index: i, percent: p.percent };
  });
  return best;
}

const dayFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Toronto', weekday: 'short', month: 'short', day: 'numeric' });
/** An overnight close up to this hour (Toronto, next day) reads without the day. */
const OVERNIGHT_UNTIL_MIN = 6 * 60;

/** "" for the viewed Toronto day, "tomorrow " for the next one, else "Mon, Jan 4, ". */
function dayPrefix(iso: string, viewedAt: Date): string {
  const d = new Date(iso);
  const date = torontoParts(d).dateISO;
  const today = torontoParts(viewedAt).dateISO;
  if (date === today) return '';
  if (date === addDaysISO(today, 1)) return 'tomorrow ';
  return `${asciiSpaces(dayFormat.format(d))}, `;
}

/** "Open until 9:00 PM", "Closed · opens tomorrow 7:30 AM" or "Hours unknown", from a spot's estimate, as seen at `viewedAt`. */
export function hoursLine(e: Pick<Estimate, 'status' | 'opensAt' | 'closesAt'>, viewedAt: Date): string {
  if (e.status === 'unknown-hours') return 'Hours unknown';
  if (e.status === 'open') {
    if (!e.closesAt) return 'Open now';
    const prefix = dayPrefix(e.closesAt, viewedAt);
    const overnight = prefix === 'tomorrow ' && torontoParts(new Date(e.closesAt)).minutes < OVERNIGHT_UNTIL_MIN;
    return `Open until ${overnight ? '' : prefix}${formatTime(e.closesAt)}`;
  }
  return e.opensAt ? `Closed · opens ${dayPrefix(e.opensAt, viewedAt)}${formatTime(e.opensAt)}` : 'Closed';
}

/** The line shown in place of live data when a building has no summary yet. */
export function liveDataNote(loading: boolean, error: string | null): string {
  if (error === null) return loading ? 'Loading live data…' : 'Live data unavailable — try again in a minute.';
  return error === 'Live data unavailable' || error === 'Live data timed out' ? 'Live data unavailable — try again in a minute.' : error;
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
