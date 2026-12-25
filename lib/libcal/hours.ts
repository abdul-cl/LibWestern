import { z } from 'zod';
import { cached } from '../cache';
import type { HoursLookup } from '../hours';
import type { DayHours, Interval } from '../types';

// Only lib/libcal/ knows LibCal URLs and response shapes.
// Whole weeks, this one included: on its last day, six of them still reach 35 days ahead, past the 30 that can be picked.
const HOURS_WEEKS = 6;
const HOURS_URL = `https://calendar.lib.uwo.ca/api_hours_grid.php?format=json&weeks=${HOURS_WEEKS}`;
const USER_AGENT = 'LibWestern/0.1 (+https://github.com/abdul-cl/LibWestern)';
const REFERER = 'https://calendar.lib.uwo.ca/allspaces';

export type HoursMap = Map<number, Map<string, DayHours>>;

const dayShape = z.object({
  date: z.string(),
  times: z.object({
    status: z.string(),
    hours: z.array(z.object({ from: z.string(), to: z.string() })).optional(),
  }),
});

// weeks[] holds objects keyed by weekday name ("Sunday" ...); only the day entries matter.
const feedShape = z.object({
  locations: z.array(
    z.object({
      lid: z.number(),
      weeks: z.array(z.record(z.string(), z.unknown())),
    }),
  ),
});

/** "8am", "4:30pm", "12am" (midnight), "12pm" (noon) to "HH:MM" 24h; null if unrecognised. */
function toHHMM(s: string): string | null {
  const m = /^\s*(\d{1,2})(?::(\d{2}))?\s*([ap])m\s*$/i.exec(s);
  if (!m) return null;
  const h12 = Number(m[1]);
  const min = m[2] === undefined ? 0 : Number(m[2]);
  if (h12 < 1 || h12 > 12 || min > 59) return null;
  const h = (h12 % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0);
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

function dayHours(times: z.infer<typeof dayShape>['times']): DayHours {
  switch (times.status) {
    case 'closed':
      return null;
    case '24hours':
      return [{ from: '00:00', to: '24:00' }];
    case 'open': {
      if (!times.hours || times.hours.length === 0) return 'unknown';
      const out: Interval[] = [];
      for (const h of times.hours) {
        const from = toHHMM(h.from);
        const to = toHHMM(h.to);
        if (from === null || to === null) return 'unknown';
        out.push({ from, to });
      }
      return out;
    }
    default:
      return 'unknown'; // text, ByApp, not-set, anything new
  }
}

/**
 * Throws on a structurally invalid document. A day with odd hours becomes 'unknown', and a
 * malformed day is left out (also 'unknown'), unless every day is malformed.
 */
export function parseLibcalHours(json: unknown): HoursMap {
  const feed = feedShape.parse(json);
  const result: HoursMap = new Map();
  let kept = 0;
  let skipped = 0;
  for (const loc of feed.locations) {
    const days = new Map<string, DayHours>();
    for (const week of loc.weeks) {
      for (const value of Object.values(week)) {
        const day = dayShape.safeParse(value);
        if (!day.success) {
          skipped++;
          continue;
        }
        days.set(day.data.date, dayHours(day.data.times));
        kept++;
      }
    }
    result.set(loc.lid, days);
  }
  if (skipped > 0) {
    // Throwing keeps a changed feed on the short failure ttl rather than cached as hours.
    if (kept === 0) throw new Error('no readable days in the hours feed');
    console.warn(`[libcal] hours: skipped ${skipped} malformed day(s)`);
  }
  return result;
}

/** Never throws: null on any network, HTTP, JSON or parse failure. */
export async function fetchLibcalHours(fetchImpl: typeof fetch = fetch): Promise<HoursMap | null> {
  try {
    const res = await fetchImpl(HOURS_URL, {
      headers: { 'User-Agent': USER_AGENT, Referer: REFERER, Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return parseLibcalHours(await res.json());
  } catch (e) {
    console.warn(`[libcal] hours failed: ${e instanceof Error ? e.message : String(e)}`);
    return null;
  }
}

/** Cached 6 h; a failure (null) is cached 60 s. */
export function fetchLibcalHoursCached(): Promise<HoursMap | null> {
  return cached('hours', 6 * 3600_000, () => fetchLibcalHours(), {
    failTtlMs: 60_000,
    isFailure: v => v === null,
  });
}

export function libcalLookup(map: HoursMap | null, lid: number): HoursLookup {
  return dateISO => {
    // null is a real answer (closed all day); only an absent entry is unknown.
    const v = map?.get(lid)?.get(dateISO);
    return v === undefined ? 'unknown' : v;
  };
}
