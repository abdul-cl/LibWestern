import { z } from 'zod';
import { cached } from '../cache';
import { addDaysISO, fromTorontoLocal, isRealDate, torontoParts } from '../time';
import type { LibcalRoom } from '../types';

// Only lib/libcal/ knows LibCal URLs and response shapes.
const GRID_URL = 'https://calendar.lib.uwo.ca/spaces/availability/grid';
const USER_AGENT = 'LibWestern/0.1 (+https://github.com/abdul-cl/LibWestern)';
const REFERER = 'https://calendar.lib.uwo.ca/allspaces';

export class LibcalShapeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LibcalShapeError';
  }
}

export interface GridSlot {
  /** "YYYY-MM-DD HH:MM:SS" Toronto wall time, as LibCal sends it. */
  start: string;
  end: string;
  /** The room's eid. */
  itemId: number;
  booked: boolean;
}

export type GridResult = { ok: true; slots: GridSlot[] } | { ok: false; reason: string };

export interface RoomStatus {
  eid: number;
  lid: number;
  name: string;
  capacity: number;
  freeNow: boolean;
  freeUntil: string | null;
  nextFreeAt: string | null;
  freeBlocks: { start: string; end: string }[];
  /** The room's own booking page, open on the day asked about. */
  bookUrl: string;
  /** The booking site has no times for it that day, free or booked: the day is not open for booking yet, or the library is closed. */
  unlisted?: true;
}

// fromTorontoLocal throws on anything else, so reject a format change at the parse boundary.
const localTime = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2}(\.\d+)?)?$/)
  .refine(s => isRealDate(s.slice(0, 10)), 'no such date');

const gridShape = z.object({
  slots: z.array(
    z.object({
      start: localTime,
      end: localTime,
      itemId: z.number(),
      className: z.string().optional(),
    }),
  ),
});

/** No className = free; any className (seen: s-lc-eq-checkout) = unavailable. */
export function parseGrid(json: unknown): GridSlot[] {
  const r = gridShape.safeParse(json);
  if (!r.success) throw new LibcalShapeError(`unexpected grid shape: ${r.error.message}`);
  return r.data.slots.map(s => ({
    start: s.start,
    end: s.end,
    itemId: s.itemId,
    booked: s.className !== undefined,
  }));
}

/** The real network call. Never throws. */
export async function fetchGridUncached(
  lid: number,
  dateISO: string,
  fetchImpl: typeof fetch = fetch,
): Promise<GridResult> {
  try {
    const body =
      `lid=${lid}&gid=0&eid=-1&seat=0&seatId=0&zone=0` +
      `&start=${dateISO}&end=${addDaysISO(dateISO, 1)}&pageIndex=0&pageSize=50`;
    const res = await fetchImpl(GRID_URL, {
      method: 'POST',
      headers: {
        'User-Agent': USER_AGENT,
        Referer: REFERER,
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body,
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { ok: true, slots: parseGrid(await res.json()) };
  } catch (e) {
    const reason = e instanceof Error ? e.message : String(e);
    console.warn(`[libcal] grid ${lid} ${dateISO} failed: ${reason}`);
    return { ok: false, reason };
  }
}

/** Cached 180 s per lid+date, failures 60 s. Never throws. */
export function fetchGrid(lid: number, dateISO: string, fetchImpl?: typeof fetch): Promise<GridResult> {
  return cached(`grid:${lid}:${dateISO}`, 180_000, () => fetchGridUncached(lid, dateISO, fetchImpl), {
    failTtlMs: 60_000,
    isFailure: r => !r.ok,
  });
}

// Reading a wall time costs two Intl lookups, and a cached grid is read for every floor and forecast point.
const slotTimes = new WeakMap<GridSlot, { start: number; end: number }>();

function timesOf(s: GridSlot): { start: number; end: number } {
  let t = slotTimes.get(s);
  if (!t) {
    t = { start: fromTorontoLocal(s.start).getTime(), end: fromTorontoLocal(s.end).getTime() };
    slotTimes.set(s, t);
  }
  return t;
}

/**
 * One status per room passed, in input order. The caller passes only that lid's rooms. LibCal drops slots as they pass, so
 * a room without any is used up if `at` is on the day it is `now`, and not listed on any other.
 */
export function summarizeRooms(slots: GridSlot[], rooms: readonly LibcalRoom[], at: Date, now: Date = at): RoomStatus[] {
  const atMs = at.getTime();
  const day = torontoParts(at).dateISO;
  const today = day === torontoParts(now).dateISO;
  const byRoom = new Map<number, { start: number; end: number; booked: boolean }[]>();
  for (const s of slots) {
    const list = byRoom.get(s.itemId) ?? [];
    list.push({ ...timesOf(s), booked: s.booked });
    byRoom.set(s.itemId, list);
  }

  return rooms.map(room => {
    const mine = (byRoom.get(room.eid) ?? []).sort((a, b) => a.start - b.start);

    // Merge contiguous free slots into runs; keep runs that haven't ended yet.
    const runs: { start: number; end: number }[] = [];
    for (const s of mine) {
      if (s.booked) continue;
      const last = runs[runs.length - 1];
      if (last && last.end === s.start) last.end = s.end;
      else runs.push({ start: s.start, end: s.end });
    }
    const upcoming = runs.filter(r => r.end > atMs);

    const current = upcoming.find(r => r.start <= atMs);
    const next = upcoming.find(r => r.start > atMs);
    const iso = (ms: number) => new Date(ms).toISOString();

    return {
      eid: room.eid,
      lid: room.lid,
      name: room.name,
      capacity: room.capacity,
      freeNow: current !== undefined,
      freeUntil: current ? iso(current.end) : null,
      nextFreeAt: !current && next ? iso(next.start) : null,
      freeBlocks: upcoming.map(r => ({ start: iso(r.start), end: iso(r.end) })),
      bookUrl: `https://calendar.lib.uwo.ca/space/${room.eid}?date=${day}`,
      ...(mine.length === 0 && !today ? { unlisted: true as const } : {}),
    };
  });
}

/** Booked share of slots starting in [at, at + window); null when there are none. */
export function bookedRatio(slots: GridSlot[], at: Date, windowMinutes = 120): number | null {
  const from = at.getTime();
  const to = from + windowMinutes * 60_000;
  let total = 0;
  let booked = 0;
  for (const s of slots) {
    const t = timesOf(s).start;
    if (t < from || t >= to) continue;
    total++;
    if (s.booked) booked++;
  }
  return total === 0 ? null : booked / total;
}
