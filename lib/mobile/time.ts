import { OVERNIGHT_UNTIL_MIN } from '@/lib/map/panel';
import { atBounds, parseAtText, wallText } from '@/lib/map/time';
import { formatTime } from '@/lib/recommend';
import { addDaysISO, torontoParts } from '@/lib/time';

const MINUTE_MS = 60_000;
const ROUND_MS = 5 * MINUTE_MS;

export interface TimePreset {
  label: string;
  /** Toronto wall time, `YYYY-MM-DDTHH:mm`. */
  at: string;
}

/** Toronto wall text of an instant rounded to the nearest 5 minutes (offsets are whole 5-minute multiples). */
function roundedWall(d: Date): string {
  return wallText(new Date(Math.round(d.getTime() / ROUND_MS) * ROUND_MS));
}

/**
 * Quick picks for the time panel; any outside `bounds` (the range the API accepts) is dropped. Before 6 AM (Toronto) the
 * night still counts as the evening before, as in the hours line, so the morning pick is this morning, not tomorrow's.
 */
export function timePresets(now: Date, bounds: { min: string; max: string } = atBounds(now)): TimePreset[] {
  const today = torontoParts(now);
  const night = today.minutes < OVERNIGHT_UNTIL_MIN;
  const all: TimePreset[] = [
    { label: 'In 1 hour', at: roundedWall(new Date(now.getTime() + 60 * MINUTE_MS)) },
    { label: 'In 3 hours', at: roundedWall(new Date(now.getTime() + 180 * MINUTE_MS)) },
    night
      ? { label: 'This morning 10 AM', at: `${today.dateISO}T10:00` }
      : { label: 'Tomorrow 10 AM', at: `${addDaysISO(today.dateISO, 1)}T10:00` },
  ];
  // Wall strings share one fixed-width format, so they compare as text.
  return all.filter(p => p.at >= bounds.min && p.at <= bounds.max);
}

const chipDay = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Toronto', weekday: 'short' });
const chipDate = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Toronto', month: 'short', day: 'numeric' });

/** "Now", or the picked time as "Fri 3 PM". Yesterday, or a week or more ahead, where a weekday could mean two days: "Jan 12, 3 PM". */
export function timeChipLabel(at: string | null, now: Date = new Date()): string {
  const d = at === null ? null : parseAtText(at);
  if (!d) return 'Now';
  const day = torontoParts(d).dateISO;
  const today = torontoParts(now).dateISO;
  const time = formatTime(d.toISOString());
  return day >= today && day < addDaysISO(today, 7) ? `${chipDay.format(d)} ${time}` : `${chipDate.format(d)}, ${time}`;
}
