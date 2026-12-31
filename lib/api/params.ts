import { z } from 'zod';
import { ME_WORDS, readMe } from '@/lib/access';
import { ROOM_LIDS, ROOM_WINDOW_DAYS } from '@/lib/roomWindow';
import { addDaysISO, fromTorontoLocal, isRealDate, torontoParts } from '@/lib/time';
import type { LatLng } from '@/lib/types';

export const CACHE_CONTROL = 's-maxage=30, stale-while-revalidate=30';

const DAY_MS = 86_400_000;
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i;
const WALL_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/;

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

/**
 * `at` defaults to now and must fall in [now - 1 day, now + 30 days]. A string with no
 * Z or UTC offset is Toronto wall time; with one, it is an instant.
 */
export function parseAt(raw: string | null, now: Date): { ok: true; at: Date } | { ok: false; error: string } {
  if (raw === null || raw === '') return { ok: true, at: now };
  let at: Date;
  // Date rolls 30 February over into March instead of rejecting it.
  if (INSTANT.test(raw) && isRealDate(raw.slice(0, 10))) {
    at = new Date(raw);
  } else if (WALL_TIME.test(raw)) {
    try {
      at = fromTorontoLocal(raw);
    } catch {
      return { ok: false, error: `invalid at: ${raw}` };
    }
  } else {
    return { ok: false, error: `invalid at: ${raw}` };
  }
  if (Number.isNaN(at.getTime())) return { ok: false, error: `invalid at: ${raw}` };
  // The brief's own example (yesterday 10:00 Toronto at 10:30 today) must pass, so "1 day back" is
  // the start of yesterday in Toronto rather than exactly now - 24 h.
  const earliest = fromTorontoLocal(`${addDaysISO(torontoParts(now).dateISO, -1)} 00:00`);
  if (at.getTime() < earliest.getTime() || at.getTime() > now.getTime() + 30 * DAY_MS) {
    return { ok: false, error: 'at must be from yesterday to 30 days ahead' };
  }
  return { ok: true, at };
}

const intString = z.string().regex(/^-?\d+$/, 'must be an integer').transform(Number);
const boolString = z.enum(['true', 'false', '1', '0']).transform(v => v === 'true' || v === '1');
const coordPart = '(-?\\d+(?:\\.\\d+)?)';
const COORDS = new RegExp(`^${coordPart},${coordPart}$`);

const fromParam = z.string().transform((s, ctx): { fromSpotId?: string; from?: LatLng } => {
  const m = COORDS.exec(s);
  if (m) {
    const lat = Number(m[1]);
    const lng = Number(m[2]);
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      ctx.addIssue({ code: 'custom', message: 'coordinates out of range' });
      return z.NEVER;
    }
    return { from: { lat, lng } };
  }
  if (!/^[a-z0-9-]+$/i.test(s)) {
    ctx.addIssue({ code: 'custom', message: 'from must be a spot id or lat,lng' });
    return z.NEVER;
  }
  return { fromSpotId: s };
});

/** What the student studies: "computer-science,graduate". */
const meParam = z.string().transform((s, ctx) => {
  const unknown = s.split(',').filter(w => w !== '' && !ME_WORDS.includes(w));
  if (unknown.length === 0) return readMe(s);
  ctx.addIssue({ code: 'custom', message: `${unknown.join(', ')} is not one of ${ME_WORDS.join(', ')}` });
  return z.NEVER;
});

/** Input: the raw query string params (all strings). Output: a RecommendQuery plus fromSpotId and at. */
export const recommendQuerySchema = z
  .object({
    from: fromParam.optional(),
    noise: z.enum(['silent', 'quiet', 'social']).optional(),
    group: intString.pipe(z.number().min(1)).optional(),
    outlets: boolString.optional(),
    food: boolString.optional(),
    noLibraries: boolString.optional(),
    /** With a spot id as `from`: leave out that spot's own building. */
    elsewhere: boolString.optional(),
    /** Also places kept for students like this. */
    for: meParam.optional(),
    limit: intString.optional(),
    at: z.string().optional(),
  })
  .transform(({ from, for: me, ...rest }) => ({ ...rest, ...(me ? { me } : {}), ...from }));

/** `lid` must be a known spaces location; `date` defaults to today and must be within [today, today + ROOM_WINDOW_DAYS] (Toronto). */
export function parseRoomsQuery(
  params: URLSearchParams,
  now: Date,
): Parsed<{ lid: number; dateISO: string }> {
  const lidRaw = params.get('lid');
  const lid = lidRaw !== null && /^\d+$/.test(lidRaw) ? Number(lidRaw) : NaN;
  if (!ROOM_LIDS.includes(lid)) return { ok: false, error: `lid must be one of ${[...ROOM_LIDS].sort().join(', ')}` };

  const today = torontoParts(now).dateISO;
  const dateISO = params.get('date') ?? today;
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(dateISO) && isRealDate(dateISO);
  if (!valid || dateISO < today || dateISO > addDaysISO(today, ROOM_WINDOW_DAYS)) {
    return { ok: false, error: `date must be YYYY-MM-DD, today through ${ROOM_WINDOW_DAYS} days ahead` };
  }
  return { ok: true, value: { lid, dateISO } };
}
